import React, { useState, useRef } from 'react';
import { Icon } from './icons';
import type { CanvasState, SourceImage, ModelConfig, ArchAsset, ArchAssetType } from '../types';
import { generateArchitecturalAsset } from '../services/geminiService';

// --- Reusable Components ---

const ImageUpload: React.FC<{
    sourceImage: SourceImage | null;
    onImageUpload: (image: SourceImage) => void;
    onRemove: () => void;
}> = ({ sourceImage, onImageUpload, onRemove }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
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

    return (
        <div
            className={`relative group border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center h-64 transition-all cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)] hover:border-[var(--border-interactive)]'}`}
            onDragOver={(e) => { e.preventDefault(); setIsDraggingOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDraggingOver(false); }}
            onDrop={(e) => { e.preventDefault(); setIsDraggingOver(false); processFile(e.dataTransfer.files[0]); }}
            onClick={() => !sourceImage && fileInputRef.current?.click()}
        >
            {sourceImage ? (
                <div className="relative w-full h-full group">
                    <img src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} alt="Uploaded" className="w-full h-full object-contain rounded-lg" />
                    <button
                        onClick={(e) => { e.stopPropagation(); onRemove(); }}
                        className="absolute top-2 right-2 bg-black/60 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    >
                        <Icon name="trash" className="w-5 h-5" />
                    </button>
                </div>
            ) : (
                <div className="text-center text-[var(--text-secondary)] pointer-events-none">
                    <Icon name="photo" className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="text-sm font-medium">Kéo thả hoặc nhấp để tải ảnh công trình</p>
                    <p className="text-xs text-[var(--text-tertiary)] mt-1">Dùng ảnh phối cảnh hoặc sketch</p>
                </div>
            )}
            <input type="file" ref={fileInputRef} onChange={(e) => e.target.files?.[0] && processFile(e.target.files[0])} className="hidden" accept="image/*" />
        </div>
    );
};

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-50 p-4" onClick={onClose}>
        <div className="relative max-w-[90vw] max-h-[90vh]" onClick={e => e.stopPropagation()}>
            <img src={imageUrl} alt="Full view" className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" />
            <button onClick={onClose} className="absolute -top-4 -right-4 bg-white text-black p-2 rounded-full shadow-lg hover:bg-gray-200"><Icon name="x-mark" className="w-6 h-6" /></button>
            <a href={imageUrl} download={`arch-asset-${Date.now()}.png`} className="absolute bottom-4 right-4 bg-[var(--bg-interactive)] text-white px-4 py-2 rounded-lg font-bold shadow-lg flex items-center gap-2 hover:bg-[var(--bg-interactive-hover)]">
                <Icon name="download" className="w-5 h-5" /> Tải về
            </a>
        </div>
    </div>
);

// --- Generator Card Component ---

const GeneratorCard: React.FC<{
    type: ArchAssetType;
    label: string;
    description: string;
    icon: string;
    isGenerating: boolean;
    onGenerate: () => void;
    isDisabled: boolean;
}> = ({ type, label, description, icon, isGenerating, onGenerate, isDisabled }) => (
    <div className="bg-[var(--bg-surface-2)] border border-[var(--border-2)] rounded-xl p-4 flex flex-col hover:border-[var(--border-interactive)] transition-all group">
        <div className="flex items-center gap-3 mb-2">
            <div className={`p-2 rounded-lg bg-[var(--bg-surface-3)] text-[var(--text-primary)] group-hover:text-[var(--text-interactive)] transition-colors`}>
                <Icon name={icon} className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-[var(--text-primary)]">{label}</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-4 flex-grow">{description}</p>
        <button
            onClick={onGenerate}
            disabled={isDisabled || isGenerating}
            className={`w-full py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-all ${isDisabled ? 'bg-[var(--bg-surface-3)] text-[var(--text-tertiary)] cursor-not-allowed' : 'bg-[var(--bg-interactive)] text-white hover:bg-[var(--bg-interactive-hover)] shadow-lg'}`}
        >
            {isGenerating ? <Icon name="sparkles" className="w-4 h-4 animate-spin" /> : <Icon name="sparkles" className="w-4 h-4" />}
            {isGenerating ? 'Đang tạo...' : 'Tạo Ngay'}
        </button>
    </div>
);

// --- Main Canvas Tab ---

interface CanvasTabProps {
    state: CanvasState;
    setState: React.Dispatch<React.SetStateAction<CanvasState>>;
    modelConfig: ModelConfig;
}

export const CanvasTab: React.FC<CanvasTabProps> = ({ state, setState, modelConfig }) => {
    const { sourceImage, generatedAssets, isGenerating, selectedStyle } = state;
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    // Initial state setup if needed
    if (!state.generatedAssets) {
        // This effect runs only once to init structure if it's empty (e.g. first load)
        // However, in React we should avoid setting state in render. 
        // We rely on App.tsx initializing it correctly or handling undefined gracefully.
    }

    const handleGenerate = async (type: ArchAssetType) => {
        if (!sourceImage) return;

        setState(prev => ({
            ...prev,
            isGenerating: { ...prev.isGenerating, [type]: true }
        }));

        try {
            const resultUrl = await generateArchitecturalAsset(sourceImage, type, selectedStyle || 'Modern Minimalist', modelConfig);
            
            if (resultUrl) {
                const newAsset: ArchAsset = {
                    id: Date.now().toString(),
                    type,
                    imageUrl: resultUrl,
                    timestamp: Date.now()
                };
                setState(prev => ({
                    ...prev,
                    generatedAssets: [newAsset, ...prev.generatedAssets]
                }));
            }
        } catch (error) {
            console.error(`Failed to generate ${type}:`, error);
            alert("Có lỗi xảy ra khi tạo ảnh. Vui lòng thử lại.");
        } finally {
            setState(prev => ({
                ...prev,
                isGenerating: { ...prev.isGenerating, [type]: false }
            }));
        }
    };

    const styleOptions = [
        "Minimalist (Tối giản)",
        "Technical Blueprint (Bản vẽ kỹ thuật)", 
        "Watercolor Sketch (Màu nước)",
        "Photorealistic (Thực tế)",
        "Diagrammatic (Sơ đồ khối)",
        "Monochrome (Đen trắng)"
    ];

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-140px)] gap-6 p-2">
            {/* Left Panel: Inputs & Controls */}
            <div className="w-full lg:w-1/3 flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-2">
                <div className="bg-[var(--bg-surface-1)] border border-[var(--border-1)] p-6 rounded-xl shadow-xl">
                    <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                        <Icon name="photo" className="w-6 h-6 text-[var(--text-accent)]"/> 1. Ảnh Công Trình
                    </h2>
                    <ImageUpload 
                        sourceImage={sourceImage} 
                        onImageUpload={(img) => setState(prev => ({ ...prev, sourceImage: img }))} 
                        onRemove={() => setState(prev => ({ ...prev, sourceImage: null }))} 
                    />
                </div>

                <div className="bg-[var(--bg-surface-1)] border border-[var(--border-1)] p-6 rounded-xl shadow-xl flex-grow">
                    <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                        <Icon name="brush" className="w-6 h-6 text-[var(--text-accent)]"/> 2. Công Cụ Tạo Board
                    </h2>
                    
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Phong cách trình bày</label>
                        <select 
                            value={selectedStyle || styleOptions[0]}
                            onChange={(e) => setState(prev => ({...prev, selectedStyle: e.target.value}))}
                            className="w-full bg-[var(--bg-surface-3)] p-3 rounded-lg text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none border border-[var(--border-2)]"
                        >
                            {styleOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                        <GeneratorCard
                            type="board"
                            label="Presentation Board"
                            description="Tạo dàn trang kiến trúc hoàn chỉnh với phối cảnh chính, biểu đồ và layout chuyên nghiệp."
                            icon="squares-plus"
                            isGenerating={isGenerating?.board}
                            onGenerate={() => handleGenerate('board')}
                            isDisabled={!sourceImage}
                        />
                        <GeneratorCard
                            type="overall"
                            label="Overall"
                            description="Tạo bảng trình bày tổng thể A1 (tỷ lệ 3:4) với phong cách tối giản, giữ nguyên thiết kế công trình."
                            icon="cube"
                            isGenerating={isGenerating?.overall}
                            onGenerate={() => handleGenerate('overall')}
                            isDisabled={!sourceImage}
                        />
                        <GeneratorCard
                            type="layout"
                            label="Layout"
                            description="Tạo bảng dàn trang chi tiết theo bố cục competition (Massing, Exploded, Text, Map, Section, Render)."
                            icon="cursor-arrow-rays"
                            isGenerating={isGenerating?.layout}
                            onGenerate={() => handleGenerate('layout')}
                            isDisabled={!sourceImage}
                        />
                        <GeneratorCard
                            type="interior_moodboard"
                            label="Interior Moodboard"
                            description="Tạo bảng moodboard nội thất cao cấp với bảng vật liệu, phối cảnh và mặt bằng chi tiết."
                            icon="home"
                            isGenerating={isGenerating?.interior_moodboard}
                            onGenerate={() => handleGenerate('interior_moodboard')}
                            isDisabled={!sourceImage}
                        />
                        <GeneratorCard
                            type="layout_2"
                            label="Advanced Layout"
                            description="Bảng trình bày kiến trúc chi tiết với sơ đồ khối, mặt cắt, mặt đứng và diễn giải ý tưởng."
                            icon="arrows-expand"
                            isGenerating={isGenerating?.layout_2}
                            onGenerate={() => handleGenerate('layout_2')}
                            isDisabled={!sourceImage}
                        />
                    </div>
                </div>
            </div>

            {/* Right Panel: Results Gallery */}
            <div className="w-full lg:w-2/3 bg-[var(--bg-surface-1)] border border-[var(--border-1)] rounded-xl shadow-xl p-6 flex flex-col overflow-hidden">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                        <Icon name="sparkles" className="w-6 h-6 text-[var(--text-accent)]"/> Thư Viện Đã Tạo
                    </h2>
                    <span className="text-sm text-[var(--text-secondary)]">{generatedAssets?.length || 0} kết quả</span>
                </div>

                <div className="flex-grow overflow-y-auto custom-scrollbar pr-2">
                    {!generatedAssets || generatedAssets.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-[var(--text-tertiary)] border-2 border-dashed border-[var(--border-2)] rounded-xl">
                            <Icon name="squares-plus" className="w-20 h-20 mb-4 opacity-20" />
                            <p className="text-lg">Chưa có nội dung nào được tạo.</p>
                            <p className="text-sm">Chọn một công cụ bên trái để bắt đầu.</p>
                        </div>
                    ) : (
                        <div className="columns-1 md:columns-2 gap-4 space-y-4">
                            {generatedAssets.map((asset) => (
                                <div key={asset.id} className="break-inside-avoid bg-[var(--bg-surface-2)] rounded-xl overflow-hidden border border-[var(--border-2)] hover:border-[var(--border-interactive)] transition-all group relative">
                                    <img 
                                        src={asset.imageUrl} 
                                        alt={asset.type} 
                                        className="w-full h-auto cursor-pointer"
                                        onClick={() => setPreviewImage(asset.imageUrl)}
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                        <button 
                                            onClick={() => setPreviewImage(asset.imageUrl)}
                                            className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm transition-all"
                                            title="Xem lớn"
                                        >
                                            <Icon name="arrows-expand" className="w-6 h-6" />
                                        </button>
                                        <a 
                                            href={asset.imageUrl} 
                                            download={`arch-board-${asset.type}-${Date.now()}.png`}
                                            className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm transition-all"
                                            title="Tải về"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Icon name="download" className="w-6 h-6" />
                                        </a>
                                    </div>
                                    <div className="p-3 bg-[var(--bg-surface-3)] flex justify-between items-center">
                                        <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                                            {asset.type === 'board' ? 'Presentation Board' : 
                                             asset.type === 'overall' ? 'Overall Board' : 
                                             asset.type === 'layout' ? 'Layout Board' :
                                             asset.type === 'interior_moodboard' ? 'Interior Moodboard' : 'Advanced Layout'}
                                        </span>
                                        <span className="text-[10px] text-[var(--text-tertiary)]">
                                            {new Date(asset.timestamp).toLocaleTimeString()}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {previewImage && <ImageViewerModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />}
        </div>
    );
};
