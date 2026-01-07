
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ShotConfig, GenerationResult } from "../types";

const convertFileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

export const generateImage = async (
  prompt: string, 
  referenceImages: File[] = [], 
  aspectRatio: string = "16:9"
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-2.5-flash-image";

  try {
    // 1. Prepare Reference Images
    const imageParts = await Promise.all(
      referenceImages.map(async (file) => ({
        inlineData: {
          data: await convertFileToBase64(file),
          mimeType: file.type,
        },
      }))
    );

    // 2. Augment Prompt to ensure reference usage
    // We add a specific instruction to ensure the model uses the provided images for consistency.
    const augmentedPrompt = referenceImages.length > 0 
      ? `[VISUAL REFERENCE INSTRUCTION]: The provided images are strict visual references. 
         Maintain the character identity (if present), clothing, lighting style, environment, and color palette from these images.
         
         [SCENE PROMPT]: ${prompt}`
      : prompt;

    // 3. Map Aspect Ratio to supported API values
    // Supported: "1:1", "3:4", "4:3", "9:16", "16:9"
    const validRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
    let finalAspectRatio = aspectRatio;

    if (!validRatios.includes(aspectRatio)) {
      // Mapping logic for unsupported ratios
      switch (aspectRatio) {
        case "21:9":
          finalAspectRatio = "16:9"; // Closest landscape
          break;
        case "3:2":
          finalAspectRatio = "4:3"; // Closest standard landscape
          break;
        case "2:3":
          finalAspectRatio = "3:4"; // Closest standard portrait
          break;
        default:
          finalAspectRatio = "16:9"; // Fallback
      }
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [...imageParts, { text: augmentedPrompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: finalAspectRatio
        }
      }
    });

    if (!response.candidates?.[0]?.content?.parts) {
      throw new Error("No image generated");
    }

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData && part.inlineData.data) {
        return part.inlineData.data;
      }
    }
    
    throw new Error("No image data found in response");
  } catch (error) {
    console.error("Image generation failed:", error);
    throw error;
  }
};

export const rewriteShot = async (
  sceneDescription: string,
  newShotType: string,
  language: 'EN' | 'CN'
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview"; // Use Flash for fast rewriting

  const prompt = `
    Context: A storyboard for the following scene: "${sceneDescription}"
    
    Task: Rewrite a specific shot description to match a NEW camera angle/shot type.
    New Shot Type: "${newShotType}"
    Target Language: ${language === 'CN' ? 'Simplified Chinese' : 'English'}
    
    Requirements:
    1. Keep the description consistent with the scene context.
    2. Focus on how the subject or environment looks from this specific new angle.
    3. Output ONLY the new description text. Do not include labels or explanations.
  `;

  const response = await ai.models.generateContent({
    model: model,
    contents: { text: prompt },
  });

  return response.text?.trim() || "";
};

export const generateStoryboardPrompt = async (
  files: File[],
  shotConfigs: ShotConfig[]
): Promise<GenerationResult> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing. Please check your environment configuration.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-pro-preview";

  const imageParts = await Promise.all(
    files.map(async (file) => ({
      inlineData: {
        data: await convertFileToBase64(file),
        mimeType: file.type,
      },
    }))
  );

  const shotInstructions = shotConfigs
    .map((shot) => `Shot ${shot.id} (Grid Position ${shot.id}): ${shot.type || "Creative Choice"}`)
    .join("\n");

  const prompt = `
    You are an expert cinematographer and AI prompt engineer.
    You have received ${files.length} reference image(s).
    
    **CRITICAL INSTRUCTION - MULTIPLE IMAGE SYNTHESIS**:
    - **Analyze ALL ${files.length} images**: You must not ignore any provided image.
    - **Combine Information**: 
      - If one image provides the character and another provides the scene, COMBINE them into the final description.
      - If images show different angles or details of the same subject, synthesize them into a unified, consistent description.
      - If images contradict, prioritize the most detailed visual information but ensure the final scene is cohesive.

    **CRITICAL INSTRUCTION - SUBJECT DETECTION**:
    1. **Character Detection**: Determine if there is a main character or person clearly visible in **ANY** of the reference images.
    2. **Scene Description Generation**:
       - **IF CHARACTER IS PRESENT**: The 'sceneDescription' MUST describe the character (appearance, clothing, pose) AND the environment/setting. Combine details from all images (e.g. Face from Image 1, Costume from Image 2, Background from Image 3).
       - **IF NO CHARACTER (SCENE ONLY)**: The 'sceneDescription' MUST describe ONLY the environment, lighting, atmosphere, and architectural/natural details. **DO NOT** invent, mention, or describe a character or person if none is present in any reference image.

    **Task**: Generate a structured storyboard prompt for a 3x3 grid image generation.
    
    1. **Reverse Engineer Scene Description**: Create the master prompt based on the subject detection and multiple-image synthesis logic above.
    2. **Generate 9 Specific Shots**: Generate specific prompts for 9 grid panels. 
       - Follow the User Requested Shot Types strictly.
       - *Adaptation Rule*: If 'Scene Only' was detected but the user requested a body-part specific shot (e.g. "Close-up (Face)"), adapt it to be a "Close-up (Detail)" of a relevant object in the scene to maintain consistency with the 'No Character' rule.
    
    User Requested Shot Types:
    ${shotInstructions}
    
    Output a JSON object containing both English and Chinese translations.
    
    The 'sceneDescription' should be the shared context.
    The 'shots' should describe the specific action, angle, or framing for that panel.
  `;

  const responseSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      sceneDescriptionEn: { type: Type.STRING, description: "Detailed scene/character description in English" },
      sceneDescriptionCn: { type: Type.STRING, description: "Detailed scene/character description in Chinese" },
      shots: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER },
            descriptionEn: { type: Type.STRING, description: "Prompt for this specific shot in English" },
            descriptionCn: { type: Type.STRING, description: "Prompt for this specific shot in Chinese" },
          },
          required: ["id", "descriptionEn", "descriptionCn"],
        },
      },
    },
    required: ["sceneDescriptionEn", "sceneDescriptionCn", "shots"],
  };

  const response = await ai.models.generateContent({
    model: model,
    contents: {
      parts: [...imageParts, { text: prompt }],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: responseSchema,
      temperature: 0.7, // Creativity balance
    },
  });

  if (!response.text) {
    throw new Error("No response from Gemini.");
  }

  try {
    const result = JSON.parse(response.text) as GenerationResult;
    return result;
  } catch (e) {
    console.error("Failed to parse JSON", response.text);
    throw new Error("Failed to parse generation result.");
  }
};
