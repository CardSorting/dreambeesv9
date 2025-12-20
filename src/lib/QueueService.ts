import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';

export interface QueueConfig {
    concurrency?: number;
    maxRetries?: number;
    retryDelay?: number; // ms
    maxQueueSize?: number; // Prevent OOM
}

export interface Task<T> {
    id: string;
    data: T;
    retries: number;
}

export type TaskHandler<T> = (data: T, taskId: string) => Promise<void>;

// Typed events for better DX
export declare interface InMemoryQueue<T> {
    on(event: 'taskAdded', listener: (id: string, data: T) => void): this;
    on(event: 'taskStarted', listener: (id: string) => void): this;
    on(event: 'taskCompleted', listener: (id: string) => void): this;
    on(event: 'taskFailed', listener: (id: string, error: Error) => void): this;
    on(event: 'taskRetried', listener: (id: string, error: Error, attempt: number) => void): this;
    on(event: 'drain', listener: () => void): this;
    on(event: 'error', listener: (error: Error) => void): this;
}

export class InMemoryQueue<T> extends EventEmitter {
    private queue: Task<T>[] = [];
    private activeCount = 0;
    private config: Required<QueueConfig>;
    private handler: TaskHandler<T>;
    private isShuttingDown = false;
    private isPaused = false;

    constructor(handler: TaskHandler<T>, config: QueueConfig = {}) {
        super();
        this.handler = handler;
        this.config = {
            concurrency: Math.max(1, config.concurrency || 1),
            maxRetries: config.maxRetries ?? 3,
            retryDelay: config.retryDelay || 1000,
            maxQueueSize: config.maxQueueSize || 2000,
        };
    }

    /**
     * Add a task to the queue safely.
     * Throws if shutting down or execution limit reached.
     */
    public add(data: T): string {
        if (this.isShuttingDown) {
            throw new Error('Queue is shutting down, cannot add new tasks');
        }
        if (this.queue.length >= this.config.maxQueueSize) {
            const error = new Error('Queue limit reached');
            this.emit('error', error);
            throw error;
        }

        const task: Task<T> = { id: uuidv4(), data, retries: 0 };
        this.queue.push(task);
        this.emit('taskAdded', task.id, data);
        this.process();
        return task.id;
    }

    /**
     * Gracefully shutdown: stops accepting tasks, waits for active to finish?
     * Note: This implementation stops accepting and returns check status.
     * Caller should await until activeCount is 0 if they want full drain.
     */
    public shutdown() {
        this.isShuttingDown = true;
    }

    /**
     * Clear all pending tasks.
     */
    public clear() {
        this.queue = [];
        this.emit('drain');
    }

    /**
     * Pause task processing.
     */
    public pause() {
        this.isPaused = true;
    }

    /**
     * Resume task processing.
     */
    public resume() {
        this.isPaused = false;
        this.process();
    }

    private process() {
        if (this.isShuttingDown && this.queue.length === 0) return;

        while (
            !this.isPaused &&
            this.activeCount < this.config.concurrency &&
            this.queue.length > 0 &&
            !this.isShuttingDown
        ) {
            const task = this.queue.shift();
            if (task) {
                this.activeCount++;
                this.executeTask(task).catch(err => {
                    // Should be caught in executeTask, but just in case
                    console.error('Critical queue error', err);
                });
            }
        }
    }

    private async executeTask(task: Task<T>) {
        try {
            this.emit('taskStarted', task.id);
            await this.handler(task.data, task.id);
            this.emit('taskCompleted', task.id);
        } catch (error: any) {
            if (task.retries < this.config.maxRetries && !this.isShuttingDown) {
                task.retries++;
                const delay = this.config.retryDelay * Math.pow(2, task.retries - 1);

                this.emit('taskRetried', task.id, error, task.retries);

                // Don't block the loop, but re-queue later
                setTimeout(() => {
                    this.queue.push(task);
                    this.process();
                }, delay);
            } else {
                this.emit('taskFailed', task.id, error);
            }
        } finally {
            this.activeCount--;
            this.process();

            if (this.activeCount === 0 && this.queue.length === 0) {
                this.emit('drain');
            }
        }
    }

    public getStatus() {
        return {
            queued: this.queue.length,
            active: this.activeCount,
            isShuttingDown: this.isShuttingDown,
            isPaused: this.isPaused
        };
    }
}
