
import React, { useState, useCallback, useEffect } from 'react';
import { Icon } from './icons';
import { generateImages } from '../services/geminiService';
import type { SourceImage, ImproveRenderState, ImproveRenderSubState, ModelConfig } from '../types';

// --- Reusable Components ---

const Section: React.FC<{ title: string; children: React.ReactNode; titleExtra?: React.ReactNode }> = ({ title, children, titleExtra }) => (
    <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl">
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
            {titleExtra}
        </div>
        {children}
    </div>
);

const ImageUpload: React.FC<{
    sourceImage: SourceImage | null;
    onImageUpload: (image: SourceImage) => void;
    onRemove: () => void;
}> = ({ sourceImage, onImageUpload, onRemove }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const processFile = (file: File) => {
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = (e.target?.result as string).split(',')[1];
                if (base64) {
                    onImageUpload({ base64, mimeType: file.type });
                }
            };
            reader.readAsDataURL(file);
        } else {
            alert('Vui lòng tải lên một tệp ảnh hợp lệ (PNG, JPG, WEBP).');
        }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            processFile(file);
        }
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(true);
    };

    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) {
            processFile(file);
        }
    };

    const handleRemove = (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevent the file dialog from opening
        onRemove();
    }

    return (
        <div>
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-48 mb-4 hover:border-[var(--border-interactive)] transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
                onClick={() => fileInputRef.current?.click()}
            >
                {sourceImage ? (
                    <>
                        <img src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} alt="Source" className="max-h-full max-w-full object-contain rounded" />
                        <button
                            onClick={handleRemove}
                            className="absolute top-1 right-1 bg-black/50 rounded-full text-white hover:bg-black/80 p-0.5 transition-colors opacity-0 group-hover:opacity-100 z-10"
                            aria-label="Remove source image"
                        >
                            <Icon name="x-circle" className="w-5 h-5" />
                        </button>
                    </>
                ) : (
                    <div className="text-center text-[var(--text-secondary)] pointer-events-none">
                        <p>Nhấp hoặc kéo tệp vào đây</p>
                        <p className="text-xs">PNG, JPG, WEBP</p>
                    </div>
                )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
        </div>
    );
};

const LoadingSpinner: React.FC<{ message?: string }> = ({ message }) => (
    <div className="flex flex-col items-center justify-center text-center p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--text-primary)]"></div>
        {message && <p className="mt-3 font-semibold text-sm text-[var(--text-secondary)]">{message}</p>}
    </div>
);

const ResultViewer: React.FC<{
    title: string;
    imageUrl: string | null;
    isLoading: boolean;
    children?: React.ReactNode;
}> = ({ title, imageUrl, isLoading, children }) => (
    <div className="bg-[var(--bg-surface-2)] p-3 rounded-lg flex flex-col">
        <h3 className="font-semibold text-md text-center text-[var(--text-accent)] mb-2">{title}</h3>
        <div className="aspect-video bg-black/20 rounded-md flex items-center justify-center flex-grow">
            {isLoading ? <LoadingSpinner /> : imageUrl ? <img src={imageUrl} alt={title} className="max-h-full max-w-full object-contain rounded-md" /> : children}
        </div>
    </div>
);

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface-4)]/80 backdrop-blur-lg border border-[var(--border-1)] rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col relative" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="absolute -top-4 -right-4 bg-[var(--bg-interactive)] text-[var(--text-interactive)] rounded-full p-2 hover:bg-[var(--bg-interactive-hover)] transition-transform duration-200 hover:scale-110 z-10"
          aria-label="Đóng"
        >
          <Icon name="x-mark" className="w-6 h-6" />
        </button>
        <div className="p-2 flex-grow overflow-auto flex items-center justify-center">
            <img src={imageUrl} alt="Fullscreen view" className="max-w-full max-h-full object-contain rounded-md" />
        </div>
      </div>
    </div>
  );
};

// --- Main Component ---
type ImproveType = 'exterior' | 'interior';

interface ImproveRenderTabProps {
    state: ImproveRenderState;
    setState: React.Dispatch<React.SetStateAction<ImproveRenderState>>;
    modelConfig: ModelConfig;
    onAdjustRequest?: (imageUrl: string) => void;
}

const dataUrlToSourceImage = (dataUrl: string): SourceImage | null => {
    const match = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (match && match[1] && match[2]) {
        return { mimeType: match[1], base64: match[2] };
    }
    return null;
}

export const ImproveRenderTab: React.FC<ImproveRenderTabProps> = ({ state: improveRenderState, setState: setImproveRenderState, modelConfig, onAdjustRequest }) => {
    const [activeImproveType, setActiveImproveType] = useState<ImproveType>('exterior');
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
    const [showProcessingSteps, setShowProcessingSteps] = useState(true);

    const isExterior = activeImproveType === 'exterior';
    const state = isExterior ? improveRenderState.exterior : improveRenderState.interior;
    
    const setState = (update: Partial<ImproveRenderSubState>) => {
        setImproveRenderState(prev => ({
            ...prev,
            [activeImproveType]: {
                ...prev[activeImproveType],
                ...update,
            }
        }));
    };
    
    // --- Prompt Options ---
    const exteriorContextOptions = ["Trên một con phố ở Việt Nam", "Tại vùng nông thôn Việt Nam", "Trong khu đô thị cao cấp ở Việt Nam", "Ở ngã 4 của đường phố Việt Nam", "Trong khu vườn nhiệt đới thuộc miền quê Việt Nam", "Nằm cạnh con đường làng Việt Nam, bao quanh bởi cây xanh hai bên ngôi nhà", "Bên trong khu vườn kiểu châu Âu rộng rãi, sang trọng", "Trên vùng đồi núi có cảnh quan thơ mộng"];
    const exteriorLightingOptions = ["Ánh sáng hoàng hôn, đèn nội thất bên trong nhà sáng nhẹ", "Bầu trời u ám, ánh sáng overcast, không xuất hiện bóng gắt", "Trời vừa mưa xong, mặt đường còn ướt, không khí trong lành", "Bình minh buổi sáng với ánh sáng trong trẻo", "Ánh sáng ban đêm, trời có trăng sáng", "Ánh sáng tự nhiên ban ngày, buổi trưa nắng gắt", "Sương mù dày vào buổi sáng sớm, mơ hồ và huyền ảo", "Ánh sáng lúc hoàng hôn, đổ bóng kéo dài"];
    
    const roomTypeOptions = [{ value: 'living_room', label: 'Phòng khách' }, { value: 'bedroom', label: 'Phòng ngủ' }, { value: 'kitchen', label: 'Nhà bếp' }, { value: 'bathroom', label: 'Phòng tắm / WC' }, { value: 'balcony', label: 'Ban công' }, { value: 'office', label: 'Phòng làm việc' }, { value: 'dining_room', label: 'Phòng ăn' }, { value: 'entryway', label: 'Lối vào' }];
    const roomStyleOptions = [{ value: 'modern', label: 'Hiện đại' }, { value: 'neoclassical', label: 'Tân cổ điển' }, { value: 'wabi_sabi', label: 'Wabi-sabi' }, { value: 'minimalism', label: 'Tối giản (Minimalism)' }, { value: 'scandinavian', label: 'Scanvadian' }, { value: 'indochine', label: 'Indochine' }, { value: 'industrial', label: 'Industrial' }, { value: 'bohemian', label: 'Bohemian' }];
    const interiorLightingOptions = ["Ánh sáng tự nhiên ban ngày từ cửa sổ lớn", "Ánh sáng vàng ấm áp từ đèn trang trí vào buổi tối", "Ánh sáng dịu nhẹ, khuếch tán (overcast)", "Ánh sáng studio, làm nổi bật chi tiết vật liệu", "Ánh sáng bình minh len lỏi qua rèm cửa", "Ánh sáng đèn neon hiện đại, cá tính"];
    
    const selectCommonStyles = "w-full bg-[var(--bg-surface-3)] p-3 rounded-md text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none appearance-none";

    const handleImageUpload = (image: SourceImage) => {
        setState({
            sourceImage: image,
            step1Image: null,
            step2Image: null,
            finalImages: [],
            isLoading: false,
            loadingMessage: '',
            currentStep: 0,
            isGeneratingFinal: false,
            customPrompt: '',
            finalPrompt: '',
        });
    };

    const handleRemoveImage = () => {
        setState({
            sourceImage: null,
            step1Image: null,
            step2Image: null,
            finalImages: [],
            isLoading: false,
            loadingMessage: '',
            currentStep: 0,
            isGeneratingFinal: false,
            customPrompt: '',
            finalPrompt: '',
        });
    };

    useEffect(() => {
        let finalPrompt;
        if (isExterior) {
            const base = 'Ảnh chụp thực tế công trình';
            const contextPart = state.context;
            const lightingPart = state.lighting;
            
            const additionalParts = [state.customPrompt, contextPart, lightingPart].filter(p => p && p.trim() !== '');
            finalPrompt = base + (additionalParts.length > 0 ? ', ' + additionalParts.join(', ') : '');
        } else {
            const base = 'Ảnh chụp thực tế nội thất căn phòng';
            
            const roomTypeText = state.roomType ? roomTypeOptions.find(o => o.value === state.roomType)?.label || '' : '';
            const roomStyleText = state.roomStyle ? `phong cách ${roomStyleOptions.find(o => o.value === state.roomStyle)?.label || ''}` : '';
            const interiorLightingText = state.interiorLighting;
            
            const additionalParts = [state.customPrompt, roomTypeText, roomStyleText, interiorLightingText].filter(p => p && p.trim() !== '');
            finalPrompt = base + (additionalParts.length > 0 ? ', ' + additionalParts.join(', ') : '');
        }
        setState({ finalPrompt });
    }, [isExterior, state.customPrompt, state.context, state.lighting, state.roomType, state.roomStyle, state.interiorLighting, setState]);

    const handleStartImprovement = useCallback(async () => {
        if (!state.sourceImage) return;

        setState({ isLoading: true, step1Image: null, step2Image: null, finalImages: [] });

        try {
            if (isExterior) {
                // --- Step 1: Background Removal ---
                setState({ loadingMessage: 'Bước 1/2: Đang xử lý ảnh gốc...', currentStep: 1 });
                const step1Prompt = `Your task is to meticulously isolate an architectural building from its surroundings. From the provided image, you must remove *everything* that is not part of the main building structure or its attached elements. This includes: all trees and plants in the yard, background scenery (like other buildings or landscapes), the sky, and the ground/street. However, you MUST KEEP the main building, any attached gates or fences, and any plants that are physically on the building itself (e.g., plants in balcony planters, hanging vines on a wall). The entire removed background must be replaced with a solid, plain white color (#FFFFFF). The final image should be a photorealistic depiction of the building structure on a clean white background, preserving its original lighting and materials.`;

                const step1Result: string[] = await generateImages(state.sourceImage, step1Prompt, activeImproveType, 1, 'Auto', null, false, true, false, modelConfig);
                if (!step1Result || step1Result.length === 0) throw new Error("Bước 1 thất bại: AI không thể xóa nền.");
                
                const step1ImageUrl = step1Result[0];
                const step1SourceImage = dataUrlToSourceImage(step1ImageUrl);
                if (!step1SourceImage) throw new Error("Bước 1 thất bại: Định dạng ảnh không hợp lệ.");

                setState({ step1Image: step1ImageUrl });

                // --- Step 2: Convert to Sketch ---
                setState({ loadingMessage: 'Bước 2/2: Đang chuyển đổi sang style sketch...', currentStep: 2 });
                const step2Prompt = `Transform this image of a building into a colored architectural sketch. It is crucial that you maintain the original colors and materials of the building. The style should resemble a hand-drawn illustration using colored pencils or light watercolor washes, with distinct, sketchy outlines. The final image must not be black and white. The background must remain solid white.`;
                
                const step2Result: string[] = await generateImages(step1SourceImage, step2Prompt, activeImproveType, 1, 'Auto', null, false, true, false, modelConfig);
                if (!step2Result || step2Result.length === 0) throw new Error("Bước 2 thất bại: AI không thể chuyển sang sketch.");

                const step2ImageUrl = step2Result[0];
                const step2SourceImage = dataUrlToSourceImage(step2ImageUrl);
                if (!step2SourceImage) throw new Error("Bước 2 thất bại: Định dạng ảnh không hợp lệ.");
                
                setState({ step2Image: step2SourceImage, loadingMessage: 'Hoàn tất! Giờ bạn có thể render lại ảnh.', currentStep: 0 });
            } else { // Interior flow - Skip Step 1
                setState({ loadingMessage: 'Đang chuyển đổi sang style sketch màu...', currentStep: 2 });
                const step2Prompt = `Transform the provided interior image into a beautiful, artistic, hand-drawn sketch with a watercolor wash. The style should be loose and expressive, focusing on linework and vibrant, transparent watercolor coloring that suggests the original materials without being photorealistic. It is critical to **completely remove all realistic lighting, shadows, and textures**. The final image should feel like an architect's concept sketch, full of life and color, not a computer-generated image.`;
                
                const step2Result: string[] = await generateImages(state.sourceImage, step2Prompt, activeImproveType, 1, 'Auto', null, false, true, false, modelConfig);
                if (!step2Result || step2Result.length === 0) throw new Error("Thất bại: AI không thể chuyển sang sketch.");

                const step2ImageUrl = step2Result[0];
                const step2SourceImage = dataUrlToSourceImage(step2ImageUrl);
                if (!step2SourceImage) throw new Error("Thất bại: Định dạng ảnh sketch không hợp lệ.");
                
                setState({ step2Image: step2SourceImage, loadingMessage: 'Hoàn tất! Giờ bạn có thể render lại ảnh.', currentStep: 0 });
            }

        } catch (error) {
            console.error("Improvement process failed:", error);
            alert(`Đã xảy ra lỗi trong quá trình cải thiện: ${error instanceof Error ? error.message : "Lỗi không xác định"}`);
            setState({ loadingMessage: `Lỗi: ${error instanceof Error ? error.message : "Lỗi không xác định"}` });
        } finally {
            setState({ isLoading: false });
        }
    }, [state.sourceImage, activeImproveType, isExterior, setState, modelConfig]);
    
    const handleGenerateFinal = useCallback(async () => {
        if (!state.step2Image) return;

        setState({ isGeneratingFinal: true, finalImages: [] });
        try {
            const finalImagesResult: string[] = await generateImages(state.step2Image, state.finalPrompt, activeImproveType, 2, '16:9', null, false, false, false, modelConfig);
             if (!finalImagesResult || finalImagesResult.length === 0) throw new Error("AI không thể render bối cảnh này.");

            setState({ finalImages: finalImagesResult });

        } catch (error) {
            console.error("Final render failed:", error);
            alert(`Lỗi khi render: ${error instanceof Error ? error.message : "Lỗi không xác định"}`);
        } finally {
            setState({ isGeneratingFinal: false });
        }
    }, [state.step2Image, state.finalPrompt, activeImproveType, setState, modelConfig]);
    
    const renderContent = () => (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column */}
            <div className="lg:col-span-1 flex flex-col gap-8">
                <Section title={`1. Tải Lên Ảnh Render ${isExterior ? 'Ngoại' : 'Nội'} Thất`}>
                    <ImageUpload
                        sourceImage={state.sourceImage}
                        onImageUpload={handleImageUpload}
                        onRemove={handleRemoveImage}
                    />
                </Section>
                <Section title="2. Bắt Đầu Quá Trình">
                    <p className="text-sm text-[var(--text-secondary)] mb-4">
                        {isExterior
                            ? 'AI sẽ thực hiện 2 bước tự động: Xử lý ảnh gốc, sau đó chuyển ảnh đã xử lý sang dạng sketch để render lại.'
                            : 'AI sẽ tự động chuyển ảnh của bạn sang dạng sketch màu để bạn có thể render lại với bối cảnh và ánh sáng mới.'
                        }
                    </p>
                    <button 
                        onClick={handleStartImprovement}
                        disabled={!state.sourceImage || state.isLoading}
                        className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
                    >
                        <Icon name="sparkles" className="w-5 h-5" />
                        {state.isLoading ? 'Đang Xử Lý...' : 'Bắt Đầu Cải Thiện'}
                    </button>
                    {state.loadingMessage && <p className="text-sm text-center text-[var(--text-secondary)] mt-3">{state.loadingMessage}</p>}
                </Section>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-2 flex flex-col gap-8">
                <Section
                    title="Các Bước Xử Lý Của AI"
                    titleExtra={
                        <button
                            onClick={() => setShowProcessingSteps(p => !p)}
                            className="p-1 rounded-full hover:bg-[var(--bg-surface-2)] text-[var(--text-secondary)] transition-colors"
                            aria-label={showProcessingSteps ? "Ẩn các bước xử lý" : "Hiện các bước xử lý"}
                            title={showProcessingSteps ? "Ẩn các bước xử lý" : "Hiện các bước xử lý"}
                        >
                            <Icon name={showProcessingSteps ? "chevron-up" : "chevron-down"} className="w-6 h-6" />
                        </button>
                    }
                >
                    <div className={`transition-all duration-500 ease-in-out overflow-hidden ${showProcessingSteps ? 'max-h-[1000px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
                        <div className={`grid grid-cols-1 ${isExterior ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                            {/* FIX: Add missing isLoading prop */}
<ResultViewer title="Ảnh Gốc" imageUrl={state.sourceImage ? `data:${state.sourceImage.mimeType};base64,${state.sourceImage.base64}` : null} isLoading={false}>
                                <p className="text-xs text-[var(--text-tertiary)] p-2">Ảnh bạn tải lên sẽ hiện ở đây.</p>
                            </ResultViewer>
                            {isExterior &&
                                <ResultViewer title="Bước 1: Xử lý nền" imageUrl={state.step1Image} isLoading={state.isLoading && state.currentStep === 1}>
                                    <p className="text-xs text-[var(--text-tertiary)] p-2">Kết quả sau khi xử lý nền.</p>
                                </ResultViewer>
                            }
                            <ResultViewer title={isExterior ? "Bước 2: Chuyển Sketch" : "Chuyển sang Sketch"} imageUrl={state.step2Image ? `data:${state.step2Image.mimeType};base64,${state.step2Image.base64}` : null} isLoading={state.isLoading && (isExterior ? state.currentStep === 2 : true)}>
                                <p className="text-xs text-[var(--text-tertiary)] p-2">Kết quả sau khi chuyển sang sketch.</p>
                            </ResultViewer>
                        </div>
                    </div>
                </Section>

                <Section title="3. Render Lại Với Prompt Tùy Chỉnh">
                    {!state.step2Image ? (
                        <div className="text-center text-[var(--text-tertiary)] py-8">
                            <p>Hoàn thành các bước trên để mở khóa phần này.</p>
                        </div>
                    ) : (
                    <div className="space-y-4">
                        <textarea
                            value={state.customPrompt}
                            onChange={(e) => setState({ customPrompt: e.target.value })}
                            placeholder="Thêm mô tả tùy chỉnh..."
                            className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-20 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                        />
                        {isExterior ? (
                            <>
                                <div>
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Bối cảnh</label>
                                    <select onChange={(e) => setState({ context: e.target.value })} value={state.context} className={`${selectCommonStyles} pr-10`} style={{ backgroundImage: 'var(--select-arrow-svg)', backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em' }}>
                                        <option value="">.... (Tự nhập prompt)</option>
                                        {exteriorContextOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Ánh sáng</label>
                                    <select onChange={(e) => setState({ lighting: e.target.value })} value={state.lighting} className={`${selectCommonStyles} pr-10`} style={{ backgroundImage: 'var(--select-arrow-svg)', backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em' }}>
                                        <option value="">.... (Tự nhập prompt)</option>
                                        {exteriorLightingOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                    </select>
                                </div>
                            </>
                        ) : (
                             <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Loại phòng</label>
                                    <select value={state.roomType} onChange={(e) => setState({ roomType: e.target.value })} className={selectCommonStyles}>
                                        <option value="">.... (Tự nhập prompt)</option>
                                        {roomTypeOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Phong cách</label>
                                    <select value={state.roomStyle} onChange={(e) => setState({ roomStyle: e.target.value })} className={selectCommonStyles}>
                                        <option value="">.... (Tự nhập prompt)</option>
                                        {roomStyleOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                    </select>
                                </div>
                                 <div className="col-span-2">
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Ánh sáng</label>
                                    <select onChange={(e) => setState({ interiorLighting: e.target.value})} value={state.interiorLighting} className={`${selectCommonStyles} pr-10`} style={{ backgroundImage: 'var(--select-arrow-svg)', backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em' }}>
                                        <option value="">.... (Tự nhập prompt)</option>
                                        {interiorLightingOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                    </select>
                                </div>
                            </div>
                        )}
                        <div className="pt-2">
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Prompt cuối cùng:</label>
                            <div className="bg-[var(--bg-surface-4)]/50 p-3 rounded-md text-sm text-[var(--text-primary)] border border-[var(--border-2)] min-h-[5rem] select-all">{state.finalPrompt}</div>
                        </div>
                        <button
                            onClick={handleGenerateFinal}
                            disabled={state.isGeneratingFinal}
                            className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-wait"
                        >
                            <Icon name="photo" className="w-5 h-5" />
                            <span>Tạo Ảnh</span>
                        </button>
                        {state.isGeneratingFinal && <LoadingSpinner message="Đang render ảnh cuối cùng..." />}
                        {state.finalImages.length > 0 && (
                            <div className="mt-4 fade-in-up">
                                <h4 className="font-semibold text-[var(--text-primary)] mb-2">Kết Quả Cuối Cùng</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {state.finalImages.map((img, index) => (
                                        <div key={index} className="relative group aspect-video">
                                            <img src={img} alt={`Final render ${index + 1}`} className="w-full h-full object-cover rounded-md" />
                                            <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20">
                                                <button onClick={() => setFullscreenImage(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Phóng To"><Icon name="arrows-expand" className="w-4 h-4" /><span>Phóng To</span></button>
                                                <button onClick={() => onAdjustRequest && onAdjustRequest(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh màu"><Icon name="adjustments" className="w-4 h-4" /><span>Chỉnh màu</span></button>
                                                <a href={img} download={`nbox-ai-improved-final-${index}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tải ảnh"><Icon name="download" className="w-4 h-4" /><span>Tải</span></a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    )}
                </Section>
            </div>
        </div>
    );

    return (
        <>
            <div className="mb-6 flex justify-center items-center gap-2 p-1.5 bg-[var(--bg-surface-2)]/50 rounded-full w-max mx-auto">
                <button onClick={() => setActiveImproveType('exterior')} className={`px-5 py-2 text-sm font-semibold rounded-full transition-colors flex items-center gap-2 ${activeImproveType === 'exterior' ? 'bg-[var(--bg-surface-3)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                    <Icon name="photo" className="w-5 h-5" /> Cải Thiện Ngoại Thất
                </button>
                <button onClick={() => setActiveImproveType('interior')} className={`px-5 py-2 text-sm font-semibold rounded-full transition-colors flex items-center gap-2 ${activeImproveType === 'interior' ? 'bg-[var(--bg-surface-3)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                    <Icon name="home" className="w-5 h-5" /> Cải Thiện Nội Thất
                </button>
            </div>

            <div className={activeImproveType === 'exterior' ? 'fade-in-up' : 'hidden'}>
                {renderContent()}
            </div>
            <div className={activeImproveType === 'interior' ? 'fade-in-up' : 'hidden'}>
                {renderContent()}
            </div>

            {fullscreenImage && (
                <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />
            )}
        </>
    );
};
