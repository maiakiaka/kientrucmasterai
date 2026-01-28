
import React from 'react';
import { Icon } from './icons';

import { Scene4x4Preview } from './Scene4x4Preview';
import { generate4x4Grid, label4x4Grid, extract4x4Panel } from '../services/geminiService';
import type { Scene4x4SyncState, ModelConfig, SourceImage } from '../types';

export const Section: React.FC<{ title: string; children: React.ReactNode; titleExtra?: React.ReactNode }> = ({ title, children, titleExtra }) => (
  <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl">
    <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
        {titleExtra}
    </div>
    {children}
  </div>
);

export const ImageUpload: React.FC<{
  sourceImage: SourceImage | null;
  onImageUpload: (image: SourceImage) => void;
  onRemove: () => void;
}> = ({ sourceImage, onImageUpload, onRemove }) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = React.useState(false);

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
        alert("Vui lòng tải lên một tệp ảnh hợp lệ (PNG, JPG, WEBP).");
    }
  };

  // --- FIX: Using event.currentTarget instead of event.target to ensure 'files' property exists ---
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDraggingOver(true); }}
      onDragLeave={(e) => { e.preventDefault(); setIsDraggingOver(false); }}
      // --- FIX: Accessing files from e.dataTransfer for DragEvent ---
      onDrop={(e) => { e.preventDefault(); setIsDraggingOver(false); if(e.dataTransfer.files && e.dataTransfer.files[0]) processFile(e.dataTransfer.files[0]); }}
      className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-64 mb-4 transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)] hover:border-[var(--border-interactive)]'}`}
      onClick={() => !sourceImage && fileInputRef.current?.click()}
    >
      {sourceImage ? (
        <>
          <img src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} alt="Source" className="max-h-full max-w-full object-contain rounded" />
          <button onClick={(e) => { e.stopPropagation(); onRemove(); }} className="absolute top-2 right-2 bg-black/60 text-white p-2 rounded-full hover:bg-red-600 transition-colors">
            <Icon name="trash" className="w-5 h-5" />
          </button>
        </>
      ) : (
        <div className="text-center text-[var(--text-secondary)] pointer-events-none">
          <Icon name="photo" className="w-12 h-12 mx-auto mb-2 opacity-50" />
          <p>Kéo thả hoặc nhấp để tải ảnh lên</p>
          <p className="text-xs text-[var(--text-tertiary)] mt-1">PNG, JPG, WEBP</p>
        </div>
      )}
      <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
    </div>
  );
};

interface Scene4x4SyncUtilityProps {
    state: Scene4x4SyncState;
    setState: (update: Partial<Scene4x4SyncState>) => void;
    modelConfig: ModelConfig;
    onGenerationComplete: (prompt: string, images: string[]) => void;
}

export const Scene4x4SyncUtility: React.FC<Scene4x4SyncUtilityProps> = ({ state, setState, modelConfig, onGenerationComplete }) => {
    const { sourceImage, gridResult, numberedGridResult, extractedPanel, isLoading, statusMessage, selectedPanelIndex } = state;

    const handleCreateGrid = async () => {
        if (!sourceImage) {
            alert("Vui lòng tải lên ảnh công trình.");
            return;
        }
        setState({ isLoading: true, statusMessage: "Đang tạo lưới 4x4 biến thể...", gridResult: null, numberedGridResult: null, extractedPanel: null });
        try {
            const grid = await generate4x4Grid(sourceImage, modelConfig);
            if (grid) setState({ gridResult: grid, currentStep: 2 });
        } catch (e) {
            console.error(e);
            alert("Không thể tạo lưới. Vui lòng thử lại.");
        } finally {
            setState({ isLoading: false });
        }
    };

    const handleNumberGrid = async () => {
        if (!gridResult) return;
        setState({ isLoading: true, statusMessage: "Đang đánh số thứ tự (1-16)..." });
        try {
            const numbered = await label4x4Grid(gridResult);
            if (numbered) setState({ numberedGridResult: numbered, currentStep: 3 });
        } catch (e) {
            console.error(e);
            alert("Lỗi khi đánh số.");
        } finally {
            setState({ isLoading: false });
        }
    };

    const handleExtract = async () => {
        if (!numberedGridResult) return;
        setState({ isLoading: true, statusMessage: `Đang trích xuất khung hình số ${selectedPanelIndex}...` });
        try {
            const result = await extract4x4Panel(numberedGridResult, selectedPanelIndex, modelConfig);
            if (result) {
                setState({ extractedPanel: result });
                onGenerationComplete(`Trích xuất Scene 4x4 Panel ${selectedPanelIndex}`, [result]);
            }
        } catch (e) {
            console.error(e);
            alert("Lỗi khi trích xuất.");
        } finally {
            setState({ isLoading: false });
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 flex flex-col gap-6">
                <Section title="1. Ảnh Nguồn">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-[var(--text-tertiary)] uppercase text-center block tracking-widest">Phối cảnh công trình</label>
                        <ImageUpload 
                            sourceImage={sourceImage} 
                            onImageUpload={(img) => setState({ sourceImage: img })} 
                            onRemove={() => setState({ sourceImage: null })}
                        />
                    </div>
                </Section>

                <Section title="2. Thực Thi Lưới">
                    <div className="space-y-4">
                        <button 
                            onClick={handleCreateGrid}
                            disabled={isLoading || !sourceImage}
                            className="w-full py-4 bg-purple-600 hover:bg-purple-700 text-white font-black rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] transform active:scale-95"
                        >
                            <Icon name="sparkles" className="w-5 h-5"/> TẠO LƯỚI 4X4 (16 BIẾN THỂ)
                        </button>

                        <button 
                            onClick={handleNumberGrid}
                            disabled={isLoading || !gridResult}
                            className="w-full py-3 bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)] font-bold rounded-xl transition-all border border-[var(--border-2)] flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Icon name="pencil" className="w-5 h-5"/> ĐÁNH SỐ THỨ TỰ (1-16)
                        </button>
                    </div>
                </Section>

                <Section title="3. Trích Xuất Chi Tiết">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center gap-3">
                            <label className="text-xs font-bold text-[var(--text-secondary)] whitespace-nowrap uppercase tracking-wider">Chọn khung:</label>
                            <select 
                                value={selectedPanelIndex}
                                onChange={(e) => setState({ selectedPanelIndex: Number(e.target.value) })}
                                className="flex-grow bg-[var(--bg-surface-3)] border border-[var(--border-2)] rounded-lg p-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-purple-500"
                            >
                                {Array.from({length: 16}, (_, i) => i + 1).map(n => <option key={n} value={n}>Khung hình số {n}</option>)}
                            </select>
                        </div>
                        <button 
                            onClick={handleExtract}
                            disabled={isLoading || !numberedGridResult}
                            className="w-full py-4 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] transform active:scale-95"
                        >
                            <Icon name="squares-plus" className="w-5 h-5"/> BẮT ĐẦU TRÍCH XUẤT
                        </button>
                    </div>
                </Section>
            </div>

            <div className="lg:col-span-2 h-full min-h-[600px]">
                <Scene4x4Preview 
                    grid={gridResult} 
                    numbered={numberedGridResult} 
                    final={extractedPanel} 
                    isLoading={isLoading} 
                    status={statusMessage}
                />
            </div>
        </div>
    );
};
