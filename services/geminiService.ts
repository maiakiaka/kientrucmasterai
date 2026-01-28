import { GoogleGenAI, Modality, Type } from "@google/genai";
import type { GenerateContentResponse } from "@google/genai";
import type { SourceImage, GeneratedPerspectivePrompts, ModelConfig } from '../types';

// --- LOGIC QUẢN LÝ KEY & XOAY VÒNG (AUTO-ROTATION) MỚI ---

const getUserKeys = (): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem('gemini_api_keys');
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const getAIClient = async (usePro: boolean, retryCount: number = 0): Promise<{ client: GoogleGenAI, model: string }> => {
  const userKeys = getUserKeys();
  let selectedKey = process.env.API_KEY; // Mặc định dùng key hệ thống

  if (userKeys.length > 0) {
    // Chọn key theo vòng tròn: lần 0 dùng key 0, lần 1 dùng key 1...
    const keyIndex = retryCount % userKeys.length;
    selectedKey = userKeys[keyIndex];
    console.log(`Using User Key #${keyIndex + 1} (Attempt ${retryCount + 1})`);
  } else {
    console.log("Using System Env Key");
  }

  if (!selectedKey) {
    // Fallback dummy nếu không có key nào để tránh crash ngay lập tức
    console.warn("No API Key found. Using dummy.");
    selectedKey = "dummy";
  }

  const client = new GoogleGenAI({ apiKey: selectedKey });

  if (usePro) {
    const win = window as any;
    if (win.aistudio) {
      const hasKey = await win.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        await win.aistudio.openSelectKey();
      }
      // Nếu dùng extension AI Studio, nó tự inject key
      return { client: new GoogleGenAI({ apiKey: process.env.API_KEY || 'dummy' }), model: 'gemini-3-pro-image-preview' };
    }
    // Khi dùng user key, ta cần khởi tạo lại client
    return { client: new GoogleGenAI({ apiKey: selectedKey }), model: 'gemini-3-pro-image-preview' };
  }

  return { client, model: 'gemini-2.5-flash-image' };
};

// Hàm Wrapper: Tự động thử key khác nếu gặp lỗi Quota hoặc Auth
async function executeWithRetry<T>(
  operation: (client: GoogleGenAI, model: string) => Promise<T>,
  usePro: boolean
): Promise<T> {
  const userKeys = getUserKeys();
  // Nếu có key user, thử tối đa số lượng key đó. Nếu không, thử 2 lần với key hệ thống.
  const maxRetries = userKeys.length > 0 ? userKeys.length : 2;
  let lastError: any;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const { client, model } = await getAIClient(usePro, attempt);
      return await operation(client, model);
    } catch (err: any) {
      const msg = err.message || String(err);
      console.warn(`Attempt ${attempt + 1} failed:`, msg);
      lastError = err;

      // Lỗi 429 (Hết tiền/Quota) hoặc 403 (Key sai/Permission) -> Thử key tiếp theo
      const isRetryable = msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("403") || msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED");

      if (isRetryable) {
        continue;
      } else {
        throw err; // Lỗi khác (VD: sai prompt) thì văng lỗi luôn
      }
    }
  }
  throw lastError;
}

// --- GIỮ NGUYÊN CÁC HÀM HELPER CŨ ---

const extractBase64Image = (response: GenerateContentResponse): string | null => {
  if (response.candidates && response.candidates.length > 0 && response.candidates[0].content && response.candidates[0].content.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
  }
  return null;
};

const getImageDimensions = (sourceImage: SourceImage): Promise<{ width: number, height: number }> => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      resolve({ width: 1024, height: 1024 });
      return;
    }
    const img = new Image();
    img.onload = () => resolve({ width: img.width, height: img.height });
    img.onerror = reject;
    img.src = `data:${sourceImage.mimeType};base64,${sourceImage.base64}`;
  });
};

const getClosestAspectRatio = (width: number, height: number): string => {
  const ratio = width / height;
  const supported = [
    { id: '1:1', val: 1 },
    { id: '16:9', val: 16 / 9 },
    { id: '9:16', val: 9 / 16 },
    { id: '4:3', val: 4 / 3 },
    { id: '3:4', val: 3 / 4 },
  ];
  const closest = supported.reduce((prev, curr) => {
    return Math.abs(curr.val - ratio) < Math.abs(prev.val - ratio) ? curr : prev;
  });
  return closest.id;
};

// --- LOGIC CHÍNH: GENERATE IMAGES (Đã bọc Wrapper Retry nhưng giữ nguyên Logic Prompt) ---

export const generateImages = async (
  sourceImage: SourceImage,
  prompt: string,
  renderType: 'exterior' | 'interior' | 'floorplan' | 'masterplan' | '3d_floorplan',
  count: number,
  aspectRatio: string,
  referenceImage: SourceImage | null = null,
  isAnglePrompt: boolean = false,
  useRawPrompt: boolean = false,
  isCompletionTask: boolean = false,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string[]> => {

  // Logic Aspect Ratio giữ nguyên
  let targetAspectRatio = aspectRatio;
  if (targetAspectRatio === 'Auto') {
    try {
      const { width, height } = await getImageDimensions(sourceImage);
      targetAspectRatio = getClosestAspectRatio(width, height);
    } catch (e) {
      targetAspectRatio = '16:9';
    }
  }

  const generationPromises = Array(count).fill(0).map(async () => {
    // Logic tạo Prompt giữ nguyên 100% từ code gốc của bạn
    let textPart = { text: prompt };
    const parts: any[] = [
      { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } },
    ];

    if (referenceImage) {
      parts.push({ inlineData: { data: referenceImage.base64, mimeType: referenceImage.mimeType } });
    }

    if (useRawPrompt) {
      // Use the prompt as-is
    } else if (isCompletionTask) {
      if (renderType === 'exterior') {
        textPart.text = `You are an expert architectural visualizer. The provided image shows an unfinished building. Your task is to complete the building photorealistically based on the following user instruction: "${prompt}". You must retain the existing structure from the image and build upon it to create a finished house. The result should be a beautiful, complete, and realistic architectural render.`;
      } else {
        textPart.text = `You are an expert interior designer. The provided image shows an unfinished, empty room. Your task is to furnish and complete the room photorealistically based on the following user instruction: "${prompt}". You must retain the existing structural elements like walls, windows, and doors from the image, and build upon it to create a finished interior scene. The final output must be a beautiful, complete, and realistic architectural render.`;
      }
    } else if (isAnglePrompt) {
      let subject: string;
      let sketchType: string;
      switch (renderType) {
        case 'exterior': subject = 'building'; sketchType = 'architectural sketch'; break;
        case 'interior': subject = 'room'; sketchType = 'interior sketch'; break;
        case 'floorplan': subject = 'room'; sketchType = '3D interior render'; break;
        case 'masterplan': subject = 'site plan'; sketchType = '3D aerial render'; break;
        case '3d_floorplan': subject = 'floorplan'; sketchType = '3D floorplan'; break;
        default: subject = 'room'; sketchType = 'interior sketch'; break;
      }
      textPart.text = `The user wants to change the camera angle of the provided ${sketchType}. Render the exact same ${subject} from the image, but from this new perspective: "${prompt}". The prompt's main goal is to define the camera shot, not to add new content to the scene.`;
    } else if (renderType === 'floorplan') {
      if (referenceImage) {
        textPart.text = `The user's prompt is: "${prompt}". You are an expert 3D architectural visualizer. Your task is to convert the provided 2D floorplan (first image) into a photorealistic 3D interior render. You MUST adhere strictly to the layout from the floorplan. The second image is a reference for style ONLY. You must apply the mood, lighting, materials, and color palette from this second image to the room generated from the floorplan. It is forbidden to copy any structural elements or furniture layout from the style reference image. The final render should be from a human-eye level perspective inside the room.`;
      } else {
        textPart.text = `You are an expert 3D architectural visualizer. Your task is to convert the provided 2D floorplan image into a photorealistic 3D interior render, viewed from a human-eye level perspective inside the room. Adhere strictly to the layout, dimensions, and placement of walls, doors, and windows as shown in the floorplan. The user's request is: "${prompt}". Create a beautiful and realistic image based on these instructions.`;
      }
    } else if (renderType === '3d_floorplan') {
      textPart.text = `${prompt}
        CRITICAL INSTRUCTIONS:
        - Input is a 2D technical floorplan. Output must be a high-quality 3D render (isometric or top-down based on the prompt).
        - Strictly maintain the wall layout, door placement, and room proportions of the source image.
        - Extrude walls to 3D.
        - Furnish the rooms according to the prompt and the function implied by the 2D plan.
        - Ensure lighting matches the requested mood.`;
    } else if (renderType === 'masterplan') {
      textPart.text = `You are an expert 3D architectural visualizer. Your task is to convert the provided 2D masterplan/site plan into a photorealistic 3D aerial render (bird's eye view).
        CRITICAL INSTRUCTIONS:
        - Strictly adhere to the zoning, road layout, and building placement shown in the masterplan.
        - Interpret the colored zones and lines as roads, green spaces, water bodies, and building footprints accurately.
        - Extrude the buildings to 3D based on their footprints.
        - User's specific instruction: "${prompt}".
        - The result must be a high-quality, realistic aerial visualization of the area.`;
    } else if (referenceImage) {
      const subjectType = renderType === 'exterior' ? 'building' : 'room';
      const shotType = renderType === 'exterior' ? 'exterior shot' : 'interior shot';
      textPart.text = `The user's prompt is: "${prompt}". You are creating a realistic architectural render. The first image is the architectural sketch. CRITICAL: You MUST use the exact structure, perspective, and camera angle from this first sketch. Do not change the view. The second image is a reference for style ONLY. You must apply the mood, lighting, and color palette from the second image to the ${subjectType} from the first sketch. It is forbidden to copy any shapes, objects, architectural elements, or scene composition (like window frames or foreground elements) from the second style-reference image. The final render must be an ${shotType} based on the user's prompt.`;
    } else if (renderType === 'interior') {
      textPart.text = `You are an expert 3D architectural visualizer specializing in photorealistic interior renders. Your task is to convert the provided interior design sketch or image into a high-quality, realistic photograph based on this request: "${prompt}".
        
        CRITICAL REQUIREMENT:
        - Strictly preserve the EXACT camera angle, perspective, and field of view of the source image.
        - Do NOT rotate, zoom, crop, or shift the composition.
        - The structural geometry (walls, windows, furniture placement) must match the input 100%.
        - Focus solely on applying photorealistic materials, textures, and lighting to the existing scene.`;
    } else {
      textPart.text = `You are an expert architectural visualizer. Your task is to convert the provided architectural sketch or image into a high-quality, photorealistic exterior render based on this request: "${prompt}".
        
        CRITICAL REQUIREMENT:
        - Strictly preserve the EXACT camera angle, perspective, and field of view of the source image.
        - Do NOT rotate, zoom, crop, or shift the composition.
        - The structural geometry must match the input 100%.
        - Focus solely on applying photorealistic materials, textures, and lighting to the existing structure.`;
    }

    if (targetAspectRatio) {
      textPart.text += `. The final image must have a ${targetAspectRatio} aspect ratio.`;
    }
    parts.push(textPart);

    // Config logic giữ nguyên
    const config: any = { responseModalities: [Modality.IMAGE] };
    if (modelConfig.usePro) {
      config.imageConfig = { imageSize: modelConfig.resolution, aspectRatio: targetAspectRatio };
    }

    // THAY ĐỔI DUY NHẤT: Bọc việc gọi API trong hàm executeWithRetry
    return executeWithRetry(async (client, model) => {
      const response = await client.models.generateContent({
        model: model,
        contents: { parts },
        config: config,
      });
      return extractBase64Image(response);
    }, modelConfig.usePro);
  });

  const results = await Promise.all(generationPromises);
  return results.filter((result): result is string => result !== null);
};

export const upscaleImage = async (
  sourceImage: SourceImage,
  target: '2k' | '4k',
  modelConfig: ModelConfig = { usePro: true, resolution: '4K' }
): Promise<string | null> => {
  // Logic upscale giữ nguyên
  let aspectRatioConfig = '1:1';
  let dimensionInfo = '';
  try {
    const { width, height } = await getImageDimensions(sourceImage);
    aspectRatioConfig = getClosestAspectRatio(width, height);
    dimensionInfo = `The original image dimensions are ${width}x${height} (Ratio approx ${(width / height).toFixed(2)}).`;
  } catch (e) {
    console.warn("Could not determine image dimensions for aspect ratio, defaulting to 1:1");
  }

  const prompt = `High-fidelity architectural image enhancement. Keep the original composition, materials, lighting, color palette, and design exactly the same. Only improve clarity, texture detail, and realism. Sharpen edges, refine fine details, correct noise and blur, restore damaged areas, and produce a crisp, high-resolution image. Do not alter objects, shapes, furniture layout, façade design, or environment. Preserve true material qualities (wood grain, stone texture, metal reflections, glass transparency). Enhance dynamic range and color balance naturally without stylistic changes.
  
  Upscale target: ${target.toUpperCase()} resolution.
  ${dimensionInfo}
  The output image MUST have the same aspect ratio as the input image. Do not crop, squeeze, or distort the subjects.`;

  const config: any = {
    responseModalities: [Modality.IMAGE],
    imageConfig: { imageSize: target.toUpperCase(), aspectRatio: aspectRatioConfig }
  };

  // Thay đổi: gọi qua wrapper
  return executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } },
          { text: prompt },
        ],
      },
      config: config,
    }
    );
    return extractBase64Image(response);
  }, true); // Upscale luôn dùng Pro
};

export const editImage = async (
  sourceImage: SourceImage,
  maskImage: SourceImage,
  prompt: string,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  let aspectRatioConfig = '1:1';
  try {
    const { width, height } = await getImageDimensions(sourceImage);
    aspectRatioConfig = getClosestAspectRatio(width, height);
  } catch (e) { }

  const engineeredPrompt = `You are an expert photo editor. You will receive an original image, a mask image, and a text prompt. Your task is to edit the original image *exclusively* within the white area defined by the mask. The black area of the mask represents the parts of the image that MUST remain completely untouched. The user's instruction for the edit is: "${prompt}". Whether this involves adding a new object, removing an existing one, or altering features, confine all changes strictly to the masked region. The final output should be a photorealistic image where the edits are seamlessly blended with the surrounding, unchanged areas. CRITICAL: Preserve the original image aspect ratio and dimensions. Do not crop.`;

  const config: any = { responseModalities: [Modality.IMAGE] };
  if (modelConfig.usePro) {
    config.imageConfig = { imageSize: modelConfig.resolution, aspectRatio: aspectRatioConfig };
  }

  // Thay đổi: gọi qua wrapper
  return executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } },
          { inlineData: { data: maskImage.base64, mimeType: maskImage.mimeType } },
          { text: engineeredPrompt },
        ],
      },
      config: config,
    });
    return extractBase64Image(response);
  }, modelConfig.usePro);
};

export const generateImageFromText = async (prompt: string, aspectRatio: string = '1:1', modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const config: any = { responseModalities: [Modality.IMAGE] };
  if (modelConfig.usePro) {
    config.imageConfig = { aspectRatio: aspectRatio, imageSize: modelConfig.resolution };
  }

  return executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: model,
      contents: { parts: [{ text: prompt }] },
      config: config
    });
    return extractBase64Image(response);
  }, modelConfig.usePro);
};

export const generateVideo = async (
  prompt: string,
  sourceImage: SourceImage | null,
  onStatusUpdate: (status: string) => void
): Promise<string | null> => {
  onStatusUpdate("Bắt đầu yêu cầu tạo video...");

  // Wrap toàn bộ logic video vào retry
  return executeWithRetry(async (client, model) => {
    // Lưu ý: Veo model độc lập, nhưng ta dùng client đã auth
    const videoParams: any = {
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt,
      config: { numberOfVideos: 1 },
    };

    if (sourceImage) {
      videoParams.image = { imageBytes: sourceImage.base64, mimeType: sourceImage.mimeType };
    }

    let operation = await client.models.generateVideos(videoParams);
    onStatusUpdate("Yêu cầu đã được gửi. Đang chờ AI xử lý. Quá trình này có thể mất vài phút.");

    let pollCount = 0;
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 10000));
      pollCount++;
      onStatusUpdate(`Đang kiểm tra tiến độ lần thứ ${pollCount}... Vui lòng kiên nhẫn.`);
      operation = await client.operations.getVideosOperation({ operation: operation });
    }

    onStatusUpdate("Xử lý hoàn tất! Đang tải video...");
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (downloadLink) {
      const response = await fetch(`${downloadLink}&key=${client.apiKey}`);
      if (!response.ok) {
        onStatusUpdate("Tải video thất bại.");
        throw new Error("Failed to download video file.");
      }
      const videoBlob = await response.blob();
      const videoUrl = URL.createObjectURL(videoBlob);
      onStatusUpdate("Sẵn sàng để xem!");
      return videoUrl;
    }
    return null;
  }, false); // Video thường không tính vào Pro/Free switch của UI
};

export const generatePerspectivePrompts = async (sourceImage: SourceImage): Promise<GeneratedPerspectivePrompts> => {
  const engineeredPrompt = `Analyze the provided architectural image. I want to generate more views of this project to create a complete set of visualizations. Suggest 3 sets of prompts for:
    1. "trungCanh": 5 Medium shots (e.g., viewing from the gate, from the garden, 3/4 view).
    2. "canCanh": 15 Artistic/Close-up shots (e.g., details of materials, balcony, window, architectural features, lighting effects).
    3. "noiThat": 10 Interior shots that would match this building's style (e.g., view from living room looking out, bedroom, kitchen).
    
    Return a VALID JSON object with keys "trungCanh", "canCanh", "noiThat". Each key must have an array of descriptive prompts in Vietnamese matching the requested counts.`;

  // Phân tích text dùng model Flash (nhẹ)
  const responseText = await executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: 'gemini-3-flash-preview', // Updated to use gemini-3-flash-preview for reasoning
      contents: {
        parts: [
          { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } },
          { text: engineeredPrompt },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            trungCanh: { type: Type.ARRAY, items: { type: Type.STRING } },
            canCanh: { type: Type.ARRAY, items: { type: Type.STRING } },
            noiThat: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["trungCanh", "canCanh", "noiThat"],
        },
      }
    });
    return response.text || "{}";
  }, false);

  try {
    const cleanJson = responseText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    return JSON.parse(cleanJson) as GeneratedPerspectivePrompts;
  } catch (e) {
    console.error("Failed to parse prompts JSON", e);
    return { trungCanh: [], canCanh: [], noiThat: [] };
  }
};

export const analyzeFloorplan = async (sourceImage: SourceImage, roomType: string, roomStyle: string): Promise<string> => {
  // Logic crop ảnh giữ nguyên
  const cropImage = async (base64: string, mimeType: string): Promise<SourceImage> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const width = img.width;
        const height = img.height / 2; // Top half
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error("Could not get canvas context")); return; }
        ctx.drawImage(img, 0, 0, width, height, 0, 0, width, height);
        const croppedBase64 = canvas.toDataURL(mimeType).split(',')[1];
        resolve({ base64: croppedBase64, mimeType });
      };
      img.onerror = reject;
      img.src = `data:${mimeType};base64,${base64}`;
    });
  };

  let imageToAnalyze = sourceImage;
  try { imageToAnalyze = await cropImage(sourceImage.base64, sourceImage.mimeType); } catch (e) { }

  const prompt = `Đóng vai kiến trúc sư, hãy phân tích mặt bằng này để viết prompt render 3D thật TỐI ƯU và NGẮN GỌN.
    Thông tin: Phòng "${roomType}", phong cách "${roomStyle}".
    
    Yêu cầu phân tích:
    1. Xác định vị trí Cửa Đi và Cửa Sổ (quan trọng để ánh sáng tự nhiên đi vào).
    2. Mô tả vị trí sắp xếp các đồ nội thất chính (Layout) đúng theo hình vẽ.
    3. Chỉ định vật liệu và màu sắc chủ đạo ở mức cơ bản, đúng phong cách (không cần mô tả hoa mỹ).
    
    Kết quả trả về là một đoạn văn mô tả liền mạch bằng tiếng Việt, không dùng gạch đầu dòng. KHÔNG bắt đầu bằng cụm từ cố định, hãy mô tả ngay vào nội dung.`;

  return executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: 'gemini-3-flash-preview', // Updated to use gemini-3-flash-preview for reasoning
      contents: {
        parts: [
          { inlineData: { data: imageToAnalyze.base64, mimeType: imageToAnalyze.mimeType } },
          { text: prompt },
        ],
      },
    });
    return response.text || "";
  }, false);
};

export const analyzeMasterplan = async (sourceImage: SourceImage): Promise<string> => {
  const prompt = `Đóng vai kiến trúc sư quy hoạch, hãy phân tích bản vẽ mặt bằng tổng thể (masterplan) này để viết prompt render 3D. 
    Yêu cầu:
    1. Viết một đoạn mô tả tổng quan về bối cảnh, môi trường và không gian.
    2. Liệt kê chi tiết các phân khu chức năng chính có trong bản vẽ. Bắt buộc sử dụng gạch đầu dòng (-) cho mỗi phân khu và xuống dòng rõ ràng (ví dụ: - Khu nhà ở...).
    Văn phong chuyên nghiệp, tập trung vào hình khối và không gian kiến trúc.
    Kết quả bắt đầu bằng: "Ảnh phối cảnh tổng thể..."`;

  return executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: 'gemini-3-flash-preview', // Updated to use gemini-3-flash-preview for reasoning
      contents: {
        parts: [
          { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } },
          { text: prompt },
        ],
      },
    });
    return response.text || "";
  }, false);
};

export const analyze3DFloorplan = async (
  sourceImage: SourceImage,
  buildingStyle: string,
  designStyle: string,
  lighting: string,
  viewType: string = 'Isometric'
): Promise<string> => {
  let perspectiveDesc = "";
  if (viewType === 'Top-down') {
    perspectiveDesc = `Top-down 3D floor plan visualization of a high-end modern ${buildingStyle}. The perspective is a straight-down aerial view showing the layout clearly.`;
  } else {
    perspectiveDesc = `Isometric 3D floor plan visualization of a high-end modern ${buildingStyle}. The perspective is an aerial cut-away view showing all rooms clearly.`;
  }

  const prompt = `You are an expert architectural visualizer. I provide a 2D floorplan image. 
    User selections:
    - Building Type: ${buildingStyle}
    - Design Style: ${designStyle}
    - Lighting: ${lighting}
    - View Type: ${viewType}

    Your task is to analyze the image and generate a structured prompt for creating a 3D floorplan render.
    
    Follow this EXACT output format:
    "${perspectiveDesc}
    
    Rooms to include: [Analyze the floorplan and list rooms visible, e.g., living room with sofa, bedroom with double bed, bathroom with tub...]
    
    Exterior: [Analyze the floorplan. If there are balconies, gardens, or terraces, describe them here. If none, write 'None'.]
    
    Style: [Combine the user selected '${designStyle}' with specific details you see or infer, e.g., ${designStyle} style with wooden floors and neutral colors...]"
    
    Do not add any other text. Fill in the brackets based on your visual analysis of the floorplan.`;

  return executeWithRetry(async (client, model) => {
    const response = await client.models.generateContent({
      model: 'gemini-3-flash-preview', // Updated to use gemini-3-flash-preview for reasoning
      contents: {
        parts: [
          { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } },
          { text: prompt },
        ],
      },
    });
    return response.text || "";
  }, false);
};

// --- CÁC HÀM TIỆN ÍCH (Giữ nguyên logic wrap generateImages, không cần sửa gì thêm vì generateImages đã sửa) ---

export type TourMoveType = 'pan-left' | 'pan-right' | 'pan-up' | 'pan-down' | 'orbit-left' | 'orbit-right' | 'zoom-in' | 'zoom-out';

export const generateVirtualTourImage = async (
  sourceImage: SourceImage,
  moveType: TourMoveType,
  magnitude: number,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  let prompt = '';
  const magnitudeText = { 15: 'a small amount', 30: 'a moderate amount', 45: 'a large amount' }[magnitude as 15 | 30 | 45] || `${magnitude} degrees`;
  const baseInstruction = "You are a virtual camera operator. Re-render the provided scene from a new perspective based on the following precise instruction. You must maintain the exact same photorealistic style, architectural details, materials, lighting, and atmosphere as the original image.";

  switch (moveType) {
    case 'pan-left': prompt = `${baseInstruction} INSTRUCTION: PAN LEFT ${magnitude} DEGREES. This is a pure yaw rotation from a fixed camera position, as if on a tripod. Do not move the camera's location.`; break;
    case 'pan-right': prompt = `${baseInstruction} INSTRUCTION: PAN RIGHT ${magnitude} DEGREES. This is a pure yaw rotation from a fixed camera position, as if on a tripod. Do not move the camera's location.`; break;
    case 'pan-up': prompt = `${baseInstruction} INSTRUCTION: TILT UP ${magnitude} DEGREES. This is a pure pitch rotation from a fixed camera position, as if on a tripod. Do not move the camera's location.`; break;
    case 'pan-down': prompt = `${baseInstruction} INSTRUCTION: TILT DOWN ${magnitude} DEGREES. This is a pure pitch rotation from a fixed camera position, as if on a tripod. Do not move the camera's location.`; break;
    case 'orbit-left': prompt = `${baseInstruction} INSTRUCTION: ORBIT LEFT ${magnitude} DEGREES. The camera's physical position must move. Circle the camera to the left around the scene's central subject, keeping it in frame. Do not change camera height or lens properties.`; break;
    case 'orbit-right': prompt = `${baseInstruction} INSTRUCTION: ORBIT RIGHT ${magnitude} DEGREES. The camera's physical position must move. Circle the camera to the right around the scene's central subject, keeping it in frame. Do not change camera height or lens properties.`; break;
    case 'zoom-in': prompt = `${baseInstruction} INSTRUCTION: OPTICAL ZOOM IN (${magnitudeText}). The camera's physical position MUST NOT change. Decrease the lens's field of view to magnify the center of the image.`; break;
    case 'zoom-out': prompt = `${baseInstruction} INSTRUCTION: OPTICAL ZOOM OUT (${magnitudeText}). The camera's physical position MUST NOT change. Increase the lens's field of view to make the scene appear farther away.`; break;
  }

  const images = await generateImages(sourceImage, prompt, 'exterior', 1, 'Auto', null, false, true, false, modelConfig);
  return images.length > 0 ? images[0] : null;
};

export const generateMoodImages = async (
  sourceImage: SourceImage,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string[]> => {
  const prompts = [
    "Ảnh chụp thực tế của công trình từ bản sketch, bối cảnh ban ngày lúc 10 giờ sáng với nắng gắt và bóng đổ sắc nét.",
    "Ảnh chụp thực tế của công trình từ bản sketch, bối cảnh giữa trưa lúc 11 giờ, trời nhiều mây (overcast) với ánh sáng mềm, khuếch tán và không có nắng trực tiếp.",
    "Ảnh chụp thực tế của công trình từ bản sketch, trong buổi hoàng hôn lúc 4 giờ chiều với ánh sáng vàng ấm và bóng đổ dài.",
    "Ảnh chụp thực tế của công trình từ bản sketch, trong giờ xanh (blue hour) khoảng 6 giờ tối, với ánh sáng xanh đậm và đèn nội thất được bật sáng.",
  ];
  const generationPromises = prompts.map(prompt =>
    generateImages(sourceImage, prompt, 'exterior', 1, 'Auto', null, false, true, false, modelConfig)
  );
  const results = await Promise.all(generationPromises);
  const flattenedResults = results.flat();
  return flattenedResults.filter((result): result is string => result !== null);
};

export const mergeFurniture = async (roomImage: SourceImage, furnitureImage: SourceImage, prompt: string, modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const engineeredPrompt = `You are an expert interior designer. I have two images: 1) An empty room, and 2) A piece of furniture or a set of furniture. Your task is to realistically place the furniture from the second image into the empty room in the first image. 
    User instruction: "${prompt}".
    Ensure the perspective, lighting, shadows, and scale are perfectly matched to the room. The result must be a photorealistic interior photograph.`;
  const results = await generateImages(roomImage, engineeredPrompt, 'interior', 1, 'Auto', furnitureImage, false, true, false, modelConfig);
  return results.length > 0 ? results[0] : null;
};

export const changeMaterial = async (sourceImage: SourceImage, referenceImage: SourceImage | null, prompt: string, modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const engineeredPrompt = `You are an expert architectural visualizer. Your task is to modify the materials or colors in the provided image based on the user's request.
     User instruction: "${prompt}".
     Keep the geometry, lighting, and composition exactly the same. Only change the surface materials/colors as requested. The result must be photorealistic.`;
  const results = await generateImages(sourceImage, engineeredPrompt, 'exterior', 1, 'Auto', referenceImage, false, true, false, modelConfig);
  return results.length > 0 ? results[0] : null;
};

export const replaceModelInImage = async (sourceImage: SourceImage, referenceImage: SourceImage, prompt: string, modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const engineeredPrompt = `You are an expert image editor. I have two images: 
    1) A source image containing a scene.
    2) A reference image containing a specific object/model.
    Your task is to REPLACE an object in the source image with the object provided in the reference image.
    User instruction on what to replace: "${prompt}".
    Crucial Instructions:
    - Identify the object in the source image that matches the user's description.
    - Remove it and realisticially place the object from the reference image in its exact position.
    - Match the perspective, scale, lighting, and shadows of the original scene perfectly.
    - The new object must look like it belongs in the photo naturally.
    `;
  const results = await generateImages(sourceImage, engineeredPrompt, 'exterior', 1, 'Auto', referenceImage, false, true, false, modelConfig);
  return results.length > 0 ? results[0] : null;
};

export const addObjectToImage = async (sourceImage: SourceImage, referenceImage: SourceImage, prompt: string, modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const engineeredPrompt = `You are an expert image editor. I have two images: 
    1) A source background image.
    2) A reference image containing an object (character, animal, or item).
    Your task is to ADD the object from the 2nd image into the 1st background image.
    User instruction on placement and context: "${prompt}".
    Crucial Instructions:
    - Insert the object naturally into the scene.
    - Match the perspective, scale, lighting, and shadows of the background perfectly.
    - If the user asks for a specific location, place it there.
    - The final result must be a photorealistic composite image.
    `;
  const results = await generateImages(sourceImage, engineeredPrompt, 'exterior', 1, 'Auto', referenceImage, false, true, false, modelConfig);
  return results.length > 0 ? results[0] : null;
};

export const insertBuildingIntoSite = async (siteImage: SourceImage, buildingImage: SourceImage, prompt: string, modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const engineeredPrompt = `You are an expert architectural visualizer. I have two images: 1) A site photo (current state), and 2) A photo or render of a building/house.
    Your task is to realistically insert the building from the second image into the site shown in the first image.
    User instruction: "${prompt}".
    Ensure the perspective, scale, lighting, and shadows match the site environment perfectly. The result must look like a real photo taken at the site.`;
  const results = await generateImages(siteImage, engineeredPrompt, 'exterior', 1, 'Auto', buildingImage, false, true, false, modelConfig);
  return results.length > 0 ? results[0] : null;
};

export const addCharacterToScene = async (sceneImage: SourceImage, characterImage: SourceImage, prompt: string, modelConfig: ModelConfig = { usePro: false, resolution: '2K' }): Promise<string | null> => {
  const engineeredPrompt = `You are an expert image editor. I have a scene image (1st image) and a character image (2nd image).
     Your task is to realisticially place the character from the 2nd image into the scene of the 1st image.
     Context/Action: "${prompt}".
     Adjust the character's lighting, shadow, and perspective to match the scene perfectly. The output must be photorealistic.`;
  const results = await generateImages(sceneImage, engineeredPrompt, 'exterior', 1, 'Auto', characterImage, false, true, false, modelConfig);
  return results.length > 0 ? results[0] : null;
};

export const colorizeFloorplan = async (sourceImage: SourceImage, stylePrompt: string, modelConfig: ModelConfig): Promise<string[]> => {
  const prompt = `You are an expert architectural illustrator. I have a 2D floorplan drawing (lines, black and white). 
    Your task is to colorize this floorplan based on the following style: "${stylePrompt}".
    CRITICAL INSTRUCTIONS:
    - You MUST maintain the EXACT layout, lines, and structure of the original floorplan. Do NOT add or remove walls/furniture.
    - Viewpoint: Top-down 2D.
    - Apply realistic or artistic textures to floors (wood, tile, carpet) and furniture.
    - Add shadows to give depth (ambient occlusion) but keep it a 2D plan.
    - The output should be a high-quality colored presentation floorplan.`;
  return await generateImages(sourceImage, prompt, 'floorplan', 2, 'Auto', null, false, true, false, modelConfig);
};

export const generateArchitecturalAsset = async (
  sourceImage: SourceImage,
  assetType: 'board' | 'overall' | 'layout' | 'interior_moodboard' | 'layout_2',
  style: string,
  modelConfig: ModelConfig
): Promise<string | null> => {
  let systemInstruction = "";
  switch (assetType) {
    case 'board':
      systemInstruction = `You are an expert architectural presentation designer.
            Task: Create a high-quality "Architectural Presentation Board" (Dàn trang kiến trúc) based on the provided building image.
            Style: ${style} (e.g., Minimalist, Competition, Technical).
            Layout Requirements:
            - The final image must look like a professionally composed A1 or A0 presentation board.
            - It MUST include the main perspective view of the building (based on the input).
            - It MUST include diagrammatic overlays or smaller secondary views (e.g., a small map, a concept diagram) arranged artistically around the main view.
            - Include placeholder architectural text/descriptions in a clean font layout.
            - Background: Clean white or light gray, typically used in architectural competitions.
            - The overall composition should be balanced, elegant, and communicative.`;
      break;
    case 'overall':
      systemInstruction = `You are an expert architectural presentation designer.
            Task: Create a high-quality "Overall" architectural poster (A1 Vertical ratio).
            Target Style: ${style}.
            Design Guidelines:
            - Adapts strictly to the "${style}" aesthetic for background, fonts, and color palette.
            - If the style is "Watercolor", use textured paper backgrounds and soft washes.
            - If "Blueprint", use technical blue/white lines.
            - If "Minimalist", use ample whitespace and clean typography.
            - Content: One large, dominant 3D render of the building (based on input), accompanied by a title block and 1-2 small conceptual diagrams.
            - The composition must be balanced and professional.`;
      break;
    case 'layout':
      systemInstruction = `You are an expert architectural presentation designer.
            Task: Create a detailed "Layout" competition board (Complex arrangement).
            Target Style: ${style}.
            Structure (Strictly follow, but adapt visuals to style):
            1. Header: Project Title in a font matching the ${style}.
            2. Massing Diagrams (Top Right): Concept evolution steps.
            3. Exploded Axonometric (Middle Left): Breaking down building layers.
            4. Text & Map (Middle Right): Project description and context map.
            5. Section Drawing (Bottom Right): 2D cut through the building.
            6. Main Perspective (Bottom): The hero shot of the building.
            Visual Requirements:
            - Color Palette: MUST match the "${style}" theme. Do not defaults to pink/salmon unless requested.
            - If "Monochrome", use greyscale/black & white.
            - If "Photorealistic", use realistic textures for diagrams.
            - The board should look like a cohesive submission for a high-end architectural competition in the requested style.`;
      break;
    case 'interior_moodboard':
      systemInstruction = `Advanced interior design presentation board showcasing a cohesive moodboard and a curated material palette, seamlessly integrated with a balanced color scheme derived from the input image.
The layout includes a clear isometric view, detailed floor plan, and selected section cuts to illustrate spatial organization, proportions, and vertical relationships.
Furniture, lighting, and décor elements are carefully selected and annotated to reflect functionality, style, and material authenticity.
All components are arranged in a well-structured, architectural layout with precise alignment and visual hierarchy.
The background color is subtly tinted and harmonized with the dominant tones of the reference image, avoiding pure white to enhance depth and visual comfort.
Overall style is clean, minimal, and professional, suitable for high-end interior concept boards, client presentations, and competition submissions`;
      break;
    case 'layout_2':
      systemInstruction = `Tạo một bảng trình bày kiến trúc (architectural presentation board) sử dụng thiết kế của tòa nhà này. Tạo các bản vẽ đặc trưng gồm: mặt bằng, mặt cắt, phối cảnh trục đo axonometric và 5 sơ đồ diễn tiến khối (massing evolution) từng bước. Tạo thêm các cảnh khác, nội thất, mặt đứng và khiến bảng trình bày trở nên mạch lạc và thu hút bằng bố cục và phần chữ được sắp xếp hợp lý.`;
      break;
  }

  // Hàm generateImages đã được sửa để hỗ trợ retry, nên ở đây gọi bình thường
  const results = await generateImages(
    sourceImage,
    systemInstruction,
    'exterior',
    1,
    'Auto',
    null,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

// --- STORYBOARD FUNCTIONS (Stub implementations) ---

export const generateStoryboardGrid = async (
  environmentImage: SourceImage,
  characterImage: SourceImage,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  const prompt = `Create a professional 3x3 storyboard grid combining the environment from the first image with the character from the second image. 
  The grid should show 9 different scenes/shots with varied camera angles and compositions. 
  Each panel should be a high-quality cinematographic shot suitable for storytelling.
  Maintain consistent character appearance and environment style across all panels.`;

  const results = await generateImages(
    environmentImage,
    prompt,
    'exterior',
    1,
    '1:1',
    characterImage,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

export const labelStoryboardGrid = async (
  gridImage: string,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  // Convert base64 string to SourceImage format
  const base64Data = gridImage.split(',')[1] || gridImage;
  const mimeType = gridImage.startsWith('data:') ? gridImage.split(';')[0].split(':')[1] : 'image/png';

  const sourceImage: SourceImage = {
    base64: base64Data,
    mimeType: mimeType
  };

  const prompt = `Take this 3x3 storyboard grid and add clear numbered labels (1-9) to each panel.
  Number them from left to right, top to bottom (1 in top-left, 9 in bottom-right).
  The numbers should be visible but not obstruct the images.
  Keep all the original artwork intact.`;

  const results = await generateImages(
    sourceImage,
    prompt,
    'exterior',
    1,
    '1:1',
    null,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

export const extractStoryboardPanel = async (
  numberedGrid: string,
  panelIndex: number,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  // Convert base64 string to SourceImage format
  const base64Data = numberedGrid.split(',')[1] || numberedGrid;
  const mimeType = numberedGrid.startsWith('data:') ? numberedGrid.split(';')[0].split(':')[1] : 'image/png';

  const sourceImage: SourceImage = {
    base64: base64Data,
    mimeType: mimeType
  };

  const prompt = `Extract panel number ${panelIndex} from this 3x3 storyboard grid.
  Create a high-resolution, standalone image of just that panel.
  Enhance the details and quality while maintaining the exact same composition and style.
  The output should be a single, clean image without any grid lines or numbers.`;

  const results = await generateImages(
    sourceImage,
    prompt,
    'exterior',
    1,
    '16:9',
    null,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

// --- SCENE 4x4 FUNCTIONS (Stub implementations) ---

export const generate4x4Grid = async (
  environmentImage: SourceImage,
  characterImage: SourceImage,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  const prompt = `Create a professional 4x4 scene grid (16 panels) combining the environment from the first image with the character from the second image. 
  The grid should show 16 different scenes/shots with varied camera angles, expressions, and compositions. 
  Each panel should be a high-quality cinematographic shot suitable for storytelling.
  Maintain consistent character appearance and environment style across all panels.`;

  const results = await generateImages(
    environmentImage,
    prompt,
    'exterior',
    1,
    '1:1',
    characterImage,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

export const label4x4Grid = async (
  gridImage: string,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  const base64Data = gridImage.split(',')[1] || gridImage;
  const mimeType = gridImage.startsWith('data:') ? gridImage.split(';')[0].split(':')[1] : 'image/png';

  const sourceImage: SourceImage = {
    base64: base64Data,
    mimeType: mimeType
  };

  const prompt = `Take this 4x4 scene grid and add clear numbered labels (1-16) to each panel.
  Number them from left to right, top to bottom (1 in top-left, 16 in bottom-right).
  The numbers should be visible but not obstruct the images.
  Keep all the original artwork intact.`;

  const results = await generateImages(
    sourceImage,
    prompt,
    'exterior',
    1,
    '1:1',
    null,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

export const extract4x4Panel = async (
  numberedGrid: string,
  panelIndex: number,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  const base64Data = numberedGrid.split(',')[1] || numberedGrid;
  const mimeType = numberedGrid.startsWith('data:') ? numberedGrid.split(';')[0].split(':')[1] : 'image/png';

  const sourceImage: SourceImage = {
    base64: base64Data,
    mimeType: mimeType
  };

  const prompt = `Extract panel number ${panelIndex} from this 4x4 scene grid.
  Create a high-resolution, standalone image of just that panel.
  Enhance the details and quality while maintaining the exact same composition and style.
  The output should be a single, clean image without any grid lines or numbers.`;

  const results = await generateImages(
    sourceImage,
    prompt,
    'exterior',
    1,
    '16:9',
    null,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};

// --- VR360 FUNCTION (Stub implementation) ---

export const generateVR360 = async (
  sourceImage: SourceImage,
  prompt: string,
  modelConfig: ModelConfig = { usePro: false, resolution: '2K' }
): Promise<string | null> => {
  const engineeredPrompt = `Create a 360-degree equirectangular panoramic view based on the provided image.
  ${prompt}
  The output should be suitable for VR/360 viewers with proper distortion and seamless horizontal edges.
  Maintain the architectural style, lighting, and atmosphere from the source image.`;

  const results = await generateImages(
    sourceImage,
    engineeredPrompt,
    'interior',
    1,
    '2:1',
    null,
    false,
    true,
    false,
    modelConfig
  );
  return results.length > 0 ? results[0] : null;
};