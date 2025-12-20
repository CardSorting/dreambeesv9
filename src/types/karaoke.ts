export interface LyricLine {
    time: number; // Time in seconds
    text: string;
}

export interface Scene {
    id: string;
    time: number;
    description: string; // The musical section (e.g., "Chorus 1")
    prompt: string;      // The visual prompt
    imageUrl: string | null;
    status: 'pending' | 'generating' | 'completed' | 'error';
}

export interface VideoSettings {
    width: number;
    height: number;
    fps: number;
}

export enum RecorderState {
    IDLE = 'IDLE',
    RECORDING = 'RECORDING',
    PROCESSING = 'PROCESSING',
    COMPLETED = 'COMPLETED',
}
