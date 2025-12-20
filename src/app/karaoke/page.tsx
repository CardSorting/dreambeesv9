'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    Play, Pause, Music, Video, AlertCircle, CheckCircle2,
    Loader2, Sparkles, ChevronRight, Upload, RefreshCw,
    Edit3, ArrowLeft, Image as ImageIcon, Film, Download, Layers, Key, Palette, Smartphone, Monitor
} from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from '../../components/karaoke/VisualizerCanvas';
import { parseLrc, formatTime } from '../../utils/karaoke/lrcParser';
import { computeHash } from '../../utils/karaoke/hashUtils';
import { LyricLine, RecorderState, Scene } from '../../types/karaoke';
import { generateBackgroundImage, generateLrcFromAudio, generateStoryboardFromAudio } from '../../services/karaoke/geminiService';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { ProjectService } from '@/services/ProjectService';
import { useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};

const ART_STYLES = [
    "Cinematic", "Anime", "Cyberpunk", "Watercolor",
    "Pixel Art", "3D Render", "Oil Painting", "Abstract",
    "Kawaii MEOWACC"
];

type Step = 'upload' | 'processing' | 'studio' | 'export';
type AspectRatio = '16:9' | '9:16';

const KaraokePage: React.FC = () => {
    const { user } = useAuth();
    const searchParams = useSearchParams();
    const projectIdParam = searchParams.get('id');

    // State
    const [projectId, setProjectId] = useState<string | null>(projectIdParam);
    const [hasApiKey, setHasApiKey] = useState(true);
    const [currentStep, setCurrentStep] = useState<Step>('upload');

    // Settings
    const [selectedStyle, setSelectedStyle] = useState<string>("Cinematic");
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');

    // Audio
    const [audioSrc, setAudioSrc] = useState<string | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);

    // Data
    const [lrcContent, setLrcContent] = useState<string>("");
    const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);
    const [scenes, setScenes] = useState<Scene[]>([]);

    // Status
    const [processingStatus, setProcessingStatus] = useState({ lyrics: 'idle', storyboard: 'idle' });
    const [recorderState, setRecorderState] = useState<RecorderState>(RecorderState.IDLE);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Audio Graph
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

    // Refs
    const audioRef = useRef<HTMLAudioElement>(null);
    const visualizerRef = useRef<VisualizerHandle>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

    // --- Effects ---

    useEffect(() => {
        setParsedLyrics(parseLrc(lrcContent));
    }, [lrcContent]);

    // Sync Audio
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const updateTime = () => setCurrentTime(audio.currentTime);
        const updateDuration = () => setDuration(audio.duration);
        const onEnded = () => {
            setIsPlaying(false);
            if (recorderState === RecorderState.RECORDING) finishRecording();
        };

        audio.addEventListener('timeupdate', updateTime);
        audio.addEventListener('loadedmetadata', updateDuration);
        audio.addEventListener('ended', onEnded);
        return () => {
            audio.removeEventListener('timeupdate', updateTime);
            audio.removeEventListener('loadedmetadata', updateDuration);
            audio.removeEventListener('ended', onEnded);
        };
    }, [recorderState]);

    // Volume
    useEffect(() => {
        if (audioRef.current) audioRef.current.volume = volume;
    }, [volume]);

    // --- AUTO-SAVE ---
    useEffect(() => {
        if (!user || !projectId || currentStep === 'upload') return;

        const saveTimeout = setTimeout(async () => {
            try {
                await ProjectService.updateProject(projectId, {
                    title: audioFile?.name || "Untitled Masterpiece",
                    lrcContent,
                    scenes,
                    aspectRatio,
                    selectedStyle
                });
                console.log("Project auto-saved!");
            } catch (err) {
                console.error("Auto-save failed", err);
            }
        }, 2000); // Debounce saves

        return () => clearTimeout(saveTimeout);
    }, [lrcContent, scenes, aspectRatio, selectedStyle, user, projectId, currentStep, audioFile]);

    // --- LOAD PROJECT ---
    useEffect(() => {
        const loadProject = async () => {
            if (!projectIdParam || !user) return;
            try {
                const project = await ProjectService.getProject(projectIdParam);
                if (project && project.userId === user.uid) {
                    setLrcContent(project.lrcContent);
                    setScenes(project.scenes);
                    setAspectRatio(project.aspectRatio);
                    setSelectedStyle(project.selectedStyle);
                    setCurrentStep('studio');
                    // Note: audio source still needs to be provided by user or stored in cloud
                }
            } catch (err) {
                console.error("Failed to load project", err);
            }
        };
        loadProject();
    }, [projectIdParam, user]);

    // --- IMAGE GENERATION QUEUE ---
    useEffect(() => {
        const processQueue = async () => {
            const pendingIndex = scenes.findIndex(s => s.status === 'pending');
            if (pendingIndex === -1) return;

            const sceneToProcess = scenes[pendingIndex];
            setScenes(prev => {
                const newScenes = [...prev];
                newScenes[pendingIndex] = { ...sceneToProcess, status: 'generating' };
                return newScenes;
            });

            try {
                const imageUrl = await generateBackgroundImage(sceneToProcess.prompt, aspectRatio);

                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[pendingIndex] = { ...sceneToProcess, imageUrl, status: 'completed' };
                    return newScenes;
                });
            } catch (err) {
                console.error(`Failed scene ${pendingIndex}`, err);
                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[pendingIndex] = { ...sceneToProcess, status: 'error' };
                    return newScenes;
                });
            }
        };

        const isGenerating = scenes.some(s => s.status === 'generating');
        if (!isGenerating && scenes.length > 0) {
            processQueue();
        }
    }, [scenes, aspectRatio]);


    // --- Logic ---

    const initAudioSystem = useCallback(() => {
        if (audioContextRef.current || !audioRef.current) return;
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        const analyserNode = ctx.createAnalyser();
        analyserNode.fftSize = 256;
        const source = ctx.createMediaElementSource(audioRef.current);
        source.connect(analyserNode);
        analyserNode.connect(ctx.destination);
        audioContextRef.current = ctx;
        sourceNodeRef.current = source;
        setAnalyser(analyserNode);
    }, []);

    const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setAudioFile(file);
        setAudioSrc(URL.createObjectURL(file));
        setCurrentTime(0);
        setLrcContent("");
        setScenes([]);
        setCurrentStep('processing');

        await startProcessing(file);
    };

    const startProcessing = async (file: File) => {
        try {
            if (file.size > 25 * 1024 * 1024) {
                throw new Error("File is too large (max 25MB).");
            }

            const base64Full = await fileToBase64(file);
            const base64Data = base64Full.split(',')[1];

            setProcessingStatus({ lyrics: 'loading', storyboard: 'loading' });

            const lyricsPromise = generateLrcFromAudio(base64Data, file.type);
            const storyboardPromise = generateStoryboardFromAudio(base64Data, file.type, selectedStyle);

            const [lyricsResult, storyboardResult] = await Promise.allSettled([lyricsPromise, storyboardPromise]);

            if (lyricsResult.status === 'fulfilled') {
                setLrcContent(lyricsResult.value);
                setProcessingStatus(prev => ({ ...prev, lyrics: 'success' }));
            } else {
                console.error("Lyrics failed", lyricsResult.reason);
                setLrcContent("[00:00.00] (Lyrics generation failed - please edit manually)");
                setProcessingStatus(prev => ({ ...prev, lyrics: 'error' }));
            }

            if (storyboardResult.status === 'fulfilled') {
                const rawScenes = storyboardResult.value;
                const safeScenes = Array.isArray(rawScenes) && rawScenes.length > 0 ? rawScenes : [{
                    time: 0, description: "Start", prompt: `Abstract ${selectedStyle} music visualization, 8k`
                }];

                const sceneObjects: Scene[] = safeScenes.map((s: any, idx: number) => ({
                    id: `scene-${idx}`,
                    time: s.time || (idx * 15),
                    description: s.description || `Scene ${idx + 1}`,
                    prompt: s.prompt || "Abstract visuals",
                    imageUrl: null,
                    status: 'pending'
                }));

                setScenes(sceneObjects);
                setProcessingStatus(prev => ({ ...prev, storyboard: 'success' }));

                // Create project in Firestore
                if (user) {
                    try {
                        const newId = await ProjectService.createProject({
                            userId: user.uid,
                            title: file.name,
                            lrcContent: lyricsResult.status === 'fulfilled' ? lyricsResult.value : "",
                            scenes: sceneObjects,
                            aspectRatio,
                            selectedStyle
                        });
                        setProjectId(newId);
                    } catch (err) {
                        console.error("Failed to initialize project in Firestore", err);
                    }
                }

                setTimeout(() => setCurrentStep('studio'), 800);
            } else {
                throw new Error("Failed to generate visual storyboard. Please try again.");
            }

        } catch (err: any) {
            console.error(err);
            setErrorMsg("Processing failed: " + err.message);
            setProcessingStatus({ lyrics: 'error', storyboard: 'error' });
        }
    };

    const togglePlay = async () => {
        if (!audioRef.current) return;
        if (!audioContextRef.current) initAudioSystem();
        if (audioContextRef.current?.state === 'suspended') await audioContextRef.current.resume();

        if (isPlaying) audioRef.current.pause();
        else audioRef.current.play();
        setIsPlaying(!isPlaying);
    };

    const startRecording = async () => {
        if (!audioRef.current || !visualizerRef.current) return;
        setRecorderState(RecorderState.RECORDING);

        try {
            const canvas = visualizerRef.current.getCanvas();
            if (!canvas) throw new Error("Canvas missing");
            if (!audioContextRef.current) initAudioSystem();
            const ctx = audioContextRef.current!;
            if (ctx.state === 'suspended') await ctx.resume();

            const dest = ctx.createMediaStreamDestination();
            if (sourceNodeRef.current) sourceNodeRef.current.connect(dest);

            const canvasStream = canvas.captureStream(30);
            const audioTrack = dest.stream.getAudioTracks()[0];
            if (audioTrack) canvasStream.addTrack(audioTrack);

            const recorder = new MediaRecorder(canvasStream, { mimeType: 'video/webm;codecs=vp9' });
            const chunks: Blob[] = [];
            recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

            recorder.onstop = async () => {
                const blob = new Blob(chunks, { type: 'video/webm' });

                // --- AUTHORIZATION LOGIC ---
                try {
                    const hash = await computeHash(blob);
                    await addDoc(collection(db, "authorized_videos"), {
                        hash: hash,
                        userId: user?.uid || 'anonymous',
                        createdAt: serverTimestamp(),
                        source: 'karaoke-genie'
                    });
                    console.log("Video authorized for upload. Hash:", hash);
                } catch (authErr) {
                    console.error("Failed to authorize video hash", authErr);
                }

                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `karaoke_genie_${Date.now()}.webm`;
                a.click();
                setRecorderState(RecorderState.COMPLETED);
                setTimeout(() => setRecorderState(RecorderState.IDLE), 3000);
            };

            mediaRecorderRef.current = recorder;
            audioRef.current.currentTime = 0;
            setCurrentTime(0);
            recorder.start();
            audioRef.current.play();
            setIsPlaying(true);
        } catch (err: any) {
            setErrorMsg("Recording Error: " + err.message);
            setRecorderState(RecorderState.IDLE);
        }
    };

    const finishRecording = () => {
        if (mediaRecorderRef.current?.state === 'recording') {
            mediaRecorderRef.current.stop();
            audioRef.current?.pause();
            setIsPlaying(false);
        }
    };

    // --- Render Steps ---

    const renderUpload = () => (
        <div className="flex flex-col items-center justify-center min-h-[80vh] animate-in fade-in zoom-in-95 duration-700 p-4">
            <div className="text-center mb-10 relative">
                <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 bg-indigo-500/20 rounded-full blur-[100px]" />
                <h1 className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-indigo-200 tracking-tighter mb-4">
                    KaraokeGenie
                </h1>
                <p className="text-slate-400 text-lg font-light tracking-wide">
                    AI-POWERED CINEMATIC MUSIC VISUALIZER
                </p>
            </div>

            <div className="w-full max-w-2xl mb-8 space-y-6">
                <div>
                    <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                        <Palette className="w-4 h-4 text-indigo-400" />
                        <span>Visual Style</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {ART_STYLES.map(style => (
                            <button
                                key={style}
                                onClick={() => setSelectedStyle(style)}
                                className={`px-4 py-3 rounded-xl border text-sm font-medium transition-all ${selectedStyle === style
                                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                                    }`}
                            >
                                {style}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                        <Monitor className="w-4 h-4 text-indigo-400" />
                        <span>Video Format</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            onClick={() => setAspectRatio('16:9')}
                            className={`flex items-center justify-center gap-3 px-4 py-4 rounded-xl border font-medium transition-all ${aspectRatio === '16:9'
                                ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                                }`}
                        >
                            <Monitor className="w-5 h-5" />
                            <span>Landscape (16:9)</span>
                        </button>
                        <button
                            onClick={() => setAspectRatio('9:16')}
                            className={`flex items-center justify-center gap-3 px-4 py-4 rounded-xl border font-medium transition-all ${aspectRatio === '9:16'
                                ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                                }`}
                        >
                            <Smartphone className="w-5 h-5" />
                            <span>Portrait (9:16)</span>
                        </button>
                    </div>
                </div>
            </div>

            <label className="group relative cursor-pointer w-full max-w-2xl aspect-[5/1] mt-2">
                <input type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-500" />
                <div className="absolute inset-0 bg-slate-900 border border-slate-700 group-hover:border-indigo-500/50 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all duration-300">
                    <Upload className="w-8 h-8 text-indigo-400 group-hover:scale-110 transition-transform" />
                    <div className="text-center">
                        <span className="text-slate-200 font-medium text-lg">Upload Song to Begin</span>
                        <p className="text-slate-500 text-sm mt-1">Supports all common audio formats</p>
                    </div>
                </div>
            </label>

            {errorMsg && (
                <div className="mt-8 text-red-400 bg-red-950/30 px-4 py-2 rounded border border-red-900 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {errorMsg}
                </div>
            )}
        </div>
    );

    const renderProcessing = () => (
        <div className="flex flex-col items-center justify-center min-h-[80vh] max-w-md mx-auto animate-in fade-in duration-500 p-4">
            <div className="w-16 h-16 mb-8 relative">
                <div className="absolute inset-0 border-4 border-slate-800 rounded-full" />
                <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin" />
                <Sparkles className="absolute inset-0 m-auto text-indigo-400 w-6 h-6 animate-pulse" />
            </div>

            <h2 className="text-2xl font-bold text-white mb-8">Analyzing Track...</h2>

            <div className="w-full space-y-3">
                <StatusRow
                    icon={Music}
                    label="Transcribing Lyrics"
                    status={processingStatus.lyrics as any}
                />
                <StatusRow
                    icon={Film}
                    label={`Designing ${selectedStyle} Storyboard`}
                    status={processingStatus.storyboard as any}
                />
            </div>

            {errorMsg && (
                <div className="mt-8 w-full text-red-400 bg-red-950/30 px-4 py-3 rounded border border-red-900 flex items-center justify-between gap-2">
                    <span className="text-sm">{errorMsg}</span>
                    <button onClick={() => setCurrentStep('upload')} className="text-xs bg-red-900/50 hover:bg-red-800 px-2 py-1 rounded">Try Again</button>
                </div>
            )}
        </div>
    );

    const renderStudio = () => {
        const completedScenes = scenes.filter(s => s.status === 'completed').length;
        const totalScenes = scenes.length;
        const progressPercent = totalScenes > 0 ? (completedScenes / totalScenes) * 100 : 0;

        const containerClass = aspectRatio === '16:9'
            ? "aspect-video w-full max-h-full"
            : "aspect-[9/16] h-full max-h-full";

        const canvasWidth = aspectRatio === '16:9' ? 1920 : 1080;
        const canvasHeight = aspectRatio === '16:9' ? 1080 : 1920;

        return (
            <div className="flex h-screen overflow-hidden bg-slate-950 text-white">
                {/* LEFT SIDEBAR: SCENES */}
                <div className="hidden md:flex w-72 bg-slate-900/50 border-r border-slate-800 flex-col backdrop-blur-xl z-20">
                    <div className="p-4 border-b border-slate-800">
                        <div className="flex justify-between items-center mb-2">
                            <span className="font-bold text-slate-400 text-xs uppercase tracking-wider">Story Scenes</span>
                            <span className="text-xs font-mono text-indigo-400">{completedScenes}/{totalScenes}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-indigo-500 transition-all duration-500 ease-out relative"
                                style={{ width: `${progressPercent}%` }}
                            >
                                {progressPercent < 100 && (
                                    <div className="absolute inset-0 bg-white/30 animate-[shimmer_1s_infinite]" />
                                )}
                            </div>
                        </div>
                        {progressPercent < 100 && (
                            <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                                <Loader2 className="w-3 h-3 animate-spin" /> Generating visuals...
                            </div>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-3">
                        {scenes.map((scene, idx) => (
                            <div
                                key={scene.id}
                                onClick={() => {
                                    if (audioRef.current) {
                                        audioRef.current.currentTime = scene.time;
                                        setCurrentTime(scene.time);
                                    }
                                }}
                                className={`group relative rounded-lg overflow-hidden border transition-all cursor-pointer ${currentTime >= scene.time && (!scenes[idx + 1] || currentTime < scenes[idx + 1].time)
                                    ? 'border-indigo-500 ring-1 ring-indigo-500/50'
                                    : 'border-slate-800 hover:border-slate-600'
                                    }`}
                            >
                                <div className="aspect-video bg-slate-950 relative">
                                    {scene.imageUrl ? (
                                        <img src={scene.imageUrl} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-700 bg-slate-900/50">
                                            {scene.status === 'generating' ? (
                                                <>
                                                    <Loader2 className="w-5 h-5 animate-spin text-indigo-500 mb-2" />
                                                    <span className="text-[10px] text-indigo-400">Generating...</span>
                                                </>
                                            ) : scene.status === 'error' ? (
                                                <AlertCircle className="w-6 h-6 text-red-500/50" />
                                            ) : (
                                                <ImageIcon className="w-6 h-6" />
                                            )}
                                        </div>
                                    )}
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                                        <div className="text-xs font-medium text-white line-clamp-1">{scene.description}</div>
                                        <div className="text-[10px] text-slate-400 font-mono">{formatTime(scene.time)}</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* CENTER: STAGE */}
                <div className="flex-1 flex flex-col relative z-10">
                    {/* Header */}
                    <div className="h-14 border-b border-slate-800 flex items-center justify-between px-4 md:px-6 bg-slate-900/30 backdrop-blur-md">
                        <div className="flex items-center gap-2 md:gap-4">
                            <button onClick={() => setCurrentStep('upload')} className="flex items-center gap-2 text-slate-500 hover:text-white transition-colors text-sm">
                                <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Start Over</span>
                            </button>
                            <div className="h-4 w-px bg-slate-800"></div>
                            <div className="flex bg-slate-800/50 rounded-lg p-0.5">
                                <button
                                    onClick={() => setAspectRatio('16:9')}
                                    className={`px-2 md:px-3 py-1 rounded-md text-[10px] md:text-xs font-medium flex items-center gap-2 transition-all ${aspectRatio === '16:9' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                                >
                                    <Monitor className="w-3 h-3" /> 16:9
                                </button>
                                <button
                                    onClick={() => setAspectRatio('9:16')}
                                    className={`px-2 md:px-3 py-1 rounded-md text-[10px] md:text-xs font-medium flex items-center gap-2 transition-all ${aspectRatio === '9:16' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                                >
                                    <Smartphone className="w-3 h-3" /> 9:16
                                </button>
                            </div>
                        </div>

                        <div className="font-semibold text-slate-200 text-xs md:text-sm tracking-wide flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                            <span className="hidden sm:inline">STUDIO MODE</span>
                        </div>

                        <button
                            onClick={() => setCurrentStep('export')}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 md:px-4 py-1.5 rounded text-xs md:text-sm font-medium transition-all flex items-center gap-2"
                        >
                            Export <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Canvas Area */}
                    <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden p-4 md:p-8">
                        <div className={`${containerClass} shadow-2xl ring-1 ring-slate-800 relative bg-slate-900 rounded-lg overflow-hidden transition-all duration-500`}>
                            <VisualizerCanvas
                                ref={visualizerRef}
                                lyrics={parsedLyrics}
                                scenes={scenes}
                                currentTime={currentTime}
                                width={canvasWidth}
                                height={canvasHeight}
                                isPlaying={isPlaying}
                                analyser={analyser}
                            />
                        </div>
                    </div>

                    {/* Bottom Transport Bar */}
                    <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center px-4 md:px-6 gap-4 md:gap-6">
                        <button
                            onClick={togglePlay}
                            className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center bg-white text-black hover:scale-105 rounded-full transition-all shadow-lg shadow-white/10"
                        >
                            {isPlaying ? <Pause className="fill-current w-4 h-4 md:w-5 md:h-5" /> : <Play className="fill-current w-4 h-4 md:w-5 md:h-5 ml-1" />}
                        </button>

                        <div className="flex-1 flex flex-col gap-2">
                            <div className="flex justify-between text-[10px] md:text-xs font-mono text-slate-400">
                                <span>{formatTime(currentTime)}</span>
                                <span>{formatTime(duration)}</span>
                            </div>
                            <div className="relative group h-2 bg-slate-800 rounded-full cursor-pointer">
                                <div
                                    className="absolute left-0 top-0 bottom-0 bg-indigo-500 rounded-full group-hover:bg-indigo-400 transition-colors"
                                    style={{ width: `${(currentTime / duration) * 100}%` }}
                                />
                                <input
                                    type="range"
                                    min="0"
                                    max={duration || 100}
                                    value={currentTime}
                                    onChange={(e) => {
                                        const t = parseFloat(e.target.value);
                                        if (audioRef.current) audioRef.current.currentTime = t;
                                        setCurrentTime(t);
                                    }}
                                    className="absolute inset-0 w-full opacity-0 cursor-pointer"
                                />
                            </div>
                        </div>

                        <div className="hidden sm:flex w-32 flex flex-col gap-1">
                            <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Volume</span>
                            <input
                                type="range" min="0" max="1" step="0.05"
                                value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))}
                                className="h-1 bg-slate-700 rounded-full accent-slate-300 cursor-pointer"
                            />
                        </div>
                    </div>
                </div>

                {/* RIGHT SIDEBAR: LYRICS */}
                <div className="hidden lg:flex w-80 bg-slate-900/50 border-l border-slate-800 flex-col backdrop-blur-xl z-20">
                    <div className="p-4 border-b border-slate-800 font-bold text-slate-400 text-xs uppercase tracking-wider flex items-center gap-2">
                        <Edit3 className="w-3 h-3" /> Lyrics Editor
                    </div>
                    <textarea
                        className="flex-1 bg-transparent p-4 text-sm font-mono text-slate-300 resize-none outline-none focus:bg-slate-800/50 transition-colors"
                        value={lrcContent}
                        onChange={(e) => setLrcContent(e.target.value)}
                        spellCheck={false}
                    />
                    <div className="p-4 border-t border-slate-800 bg-slate-900/80">
                        <button
                            onClick={() => {
                                if (audioFile) startProcessing(audioFile);
                            }}
                            className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded border border-slate-700 flex items-center justify-center gap-2 transition-all"
                        >
                            <RefreshCw className="w-3 h-3" /> Regenerate Analysis
                        </button>
                    </div>
                </div>
            </div>
        )
    };

    const renderExport = () => {
        const containerClass = aspectRatio === '16:9'
            ? "relative w-[90vw] md:w-[80vw] aspect-video"
            : "relative h-[80vh] aspect-[9/16]";

        const canvasWidth = aspectRatio === '16:9' ? 1920 : 1080;
        const canvasHeight = aspectRatio === '16:9' ? 1080 : 1920;

        return (
            <div className="flex flex-col items-center justify-center h-screen bg-black relative text-white">
                <div className="absolute top-8 left-8 z-50">
                    <button onClick={() => setCurrentStep('studio')} className="text-white/50 hover:text-white flex items-center gap-2 transition-colors">
                        <ArrowLeft className="w-5 h-5" /> Back to Studio
                    </button>
                </div>

                <div className={`${containerClass} bg-black shadow-2xl ring-1 ring-slate-800 rounded-lg overflow-hidden group transition-all duration-500`}>
                    <VisualizerCanvas
                        ref={visualizerRef}
                        lyrics={parsedLyrics}
                        scenes={scenes}
                        currentTime={currentTime}
                        width={canvasWidth}
                        height={canvasHeight}
                        isPlaying={isPlaying}
                        analyser={analyser}
                    />

                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center backdrop-blur-sm">
                        {recorderState === RecorderState.IDLE || recorderState === RecorderState.COMPLETED ? (
                            <button
                                onClick={startRecording}
                                className="bg-white text-black px-8 md:px-10 py-4 md:py-5 rounded-full font-bold text-lg md:text-xl hover:scale-110 transition-transform shadow-[0_0_50px_rgba(255,255,255,0.3)] flex items-center gap-4"
                            >
                                <div className="w-3 h-3 md:w-4 md:h-4 bg-red-600 rounded-full animate-pulse" />
                                START RECORDING
                            </button>
                        ) : (
                            <div className="flex flex-col items-center gap-4">
                                <div className="w-12 h-12 md:w-16 md:h-16 border-4 border-white/20 border-t-red-500 rounded-full animate-spin" />
                                <span className="text-white font-mono tracking-widest uppercase text-xs md:text-sm">Recording in progress</span>
                            </div>
                        )}
                    </div>

                    {recorderState === RecorderState.RECORDING && (
                        <div className="absolute top-4 md:top-8 right-4 md:right-8 flex items-center gap-2 bg-red-600 text-white px-3 md:px-4 py-1.5 rounded text-xs md:text-sm font-bold animate-pulse z-20">
                            REC
                        </div>
                    )}
                </div>

                {recorderState === RecorderState.COMPLETED && (
                    <div className="mt-8 flex items-center gap-2 text-green-400 animate-in slide-in-from-bottom-4">
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Video saved successfully</span>
                    </div>
                )}
            </div>
        )
    };

    return (
        <ProtectedRoute>
            <div className="bg-slate-950 min-h-screen font-sans selection:bg-indigo-500/30">
                <audio ref={audioRef} src={audioSrc || undefined} crossOrigin="anonymous" />

                {errorMsg && currentStep !== 'processing' && currentStep !== 'upload' && (
                    <div className="fixed top-4 right-4 z-[100] bg-red-500 text-white px-6 py-4 rounded shadow-2xl animate-in slide-in-from-top-4 flex items-center gap-4">
                        <AlertCircle className="w-5 h-5" />
                        {errorMsg}
                        <button onClick={() => setErrorMsg(null)} className="ml-2 opacity-50 hover:opacity-100">✕</button>
                    </div>
                )}

                {currentStep === 'upload' && renderUpload()}
                {currentStep === 'processing' && renderProcessing()}
                {currentStep === 'studio' && renderStudio()}
                {currentStep === 'export' && renderExport()}
            </div>
        </ProtectedRoute>
    );
};

const StatusRow = ({ icon: Icon, label, status }: { icon: any, label: string, status: 'idle' | 'loading' | 'success' | 'error' }) => (
    <div className="bg-slate-900 border border-slate-800 p-4 rounded flex items-center justify-between w-full">
        <div className="flex items-center gap-4 text-slate-300">
            <Icon className="w-5 h-5 text-indigo-400" />
            <span className="font-medium text-sm">{label}</span>
        </div>
        {status === 'loading' && <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />}
        {status === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
        {status === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
        {status === 'idle' && <div className="w-2 h-2 bg-slate-700 rounded-full" />}
    </div>
);

export default KaraokePage;
