import { GoogleGenAI, Type } from "@google/genai";

const getClient = () => {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API Key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY in .env.local");
    }
    return new GoogleGenAI({ apiKey });
};

export const generateBackgroundImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    const ai = getClient();

    // Upgrade to Pro Image model for cinematic quality
    // Note: 1K resolution is used for balance of speed and quality in the web preview
    const model = (ai as any).getGenerativeModel({
        model: 'gemini-3-pro-image-preview',
    });

    const response = await model.generateContent({
        contents: [{
            role: 'user',
            parts: [{
                text: `Generate a high-quality 4k wallpaper. Style: ${prompt}. No text.`,
            }],
        }],
        generationConfig: {
            // @ts-ignore - Extension for image generation
            imageConfig: {
                imageSize: '1K',
                aspectRatio: aspectRatio as any
            }
        }
    });

    const parts = response.response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
        if (part.inlineData) {
            return `data:image/png;base64,${part.inlineData.data}`;
        }
    }

    throw new Error("No image generated");
};

export const generateLrcFromAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
    const ai = getClient();
    const model = (ai as any).getGenerativeModel({
        model: 'gemini-2.5-flash',
    });

    const response = await model.generateContent({
        contents: [{
            role: 'user',
            parts: [
                {
                    text: "Listen to this audio. Transcribe the lyrics and format them as a standard LRC file. Timestamps must be extremely accurate to the vocals [mm:ss.xx]. Return ONLY the LRC content, no code blocks."
                },
                {
                    inlineData: {
                        mimeType: mimeType,
                        data: audioBase64
                    }
                }
            ]
        }],
    });

    let text = response.response.text() || "";
    text = text.replace(/```lrc/g, '').replace(/```/g, '').trim();
    return text;
};

export const generateStoryboardFromAudio = async (audioBase64: string, mimeType: string, style: string): Promise<any[]> => {
    const ai = getClient();

    // Expand custom style description if needed
    let stylePrompt = style;
    if (style === "Kawaii MEOWACC") {
        stylePrompt = "MEOWACC style: playful, kawaii-tech visual language blending pastel Y2K internet aesthetics with cozy cat-themed charm. Early-2000s web culture reborn, soft gradients, bubbly shapes, expressive neko energy. Pastel color palettes (pinks, blues, lavenders, creams), rounded shapes, soft glow effects, sparkles. Cat motifs (ears, paws, whiskers) as visual accents.";
    }

    const model = (ai as any).getGenerativeModel({
        model: 'gemini-2.5-flash',
        generationConfig: {
            responseMimeType: "application/json",
            // @ts-ignore - responseSchema is supported in later SDK versions
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        time: { type: Type.NUMBER },
                        description: { type: Type.STRING },
                        prompt: { type: Type.STRING }
                    },
                    required: ["time", "description", "prompt"]
                }
            }
        }
    });

    const response = await model.generateContent({
        contents: [{
            role: 'user',
            parts: [
                {
                    text: `Listen to this song. Break it down into 8 to 12 distinct musical sections (e.g., Intro, Verse 1, Chorus, Bridge, Outro) based on mood/tempo changes. 
            For each section, provide:
            1. 'time': Start time in seconds (number).
            2. 'description': Name of section (string).
            3. 'prompt': A highly descriptive, artistic visual prompt for an image generator that captures the mood of this specific section.
            
            GUIDELINES:
            - VISUAL STYLE: ${stylePrompt}. 8k resolution, high fidelity.
            - CAMERA WORK: Vary camera angles significantly between sections. Use keywords like "Wide establishing shot", "Extreme close-up", "Dutch angle", "Overhead drone shot", "Low angle looking up".
            - PROGRESSION: The visual intensity should match the song's energy.
            - THEME: Maintain a cohesive narrative theme but change the perspective and environment dynamics.
            
            Return raw JSON.`
                },
                {
                    inlineData: {
                        mimeType: mimeType,
                        data: audioBase64
                    }
                }
            ]
        }],
    });

    try {
        return JSON.parse(response.response.text() || "[]");
    } catch (e) {
        console.error("Failed to parse storyboard JSON", e);
        return [];
    }
};

// Fallback if we just have text
export const generateLrcFromText = async (rawText: string, songDuration: number): Promise<string> => {
    const ai = getClient();
    const model = (ai as any).getGenerativeModel({
        model: 'gemini-2.5-flash',
    });
    const prompt = `Convert these lyrics to LRC format for a ${Math.floor(songDuration)}s song. Distribute lines evenly. Return ONLY LRC content. Lyrics: ${rawText}`;
    const response = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });
    return (response.response.text() || "").replace(/```lrc/g, '').replace(/```/g, '').trim();
};
