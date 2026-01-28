
import React, { useState } from 'react';
import { Icon } from './icons';

interface StoryboardPreviewProps {
    grid: string | null;
    numbered: string | null;
    final: string | null;
    isLoading: boolean;
    status: string;
}

export const StoryboardPreview: React.FC<StoryboardPreviewProps> = ({ grid, numbered, final, isLoading, status }) => {
    const [fullscreen, setFullscreen] = useState<string | null>(null);

    return (
        <div className="bg-[var(--bg-surface-1)] border border-[var(--border-1)] rounded-xl p-6 shadow-xl h-full flex flex-col relative overflow-hidden">
            <h2 className="text-lg font-bold text-[var(--text-primary)] mb-6 flex items-center gap-2">
                <Icon name="photo" className="w-5 h-5 text-indigo-500" />
                Kết Quả Storyboard
            </h2>

            {isLoading && (
                <div className="absolute inset-0 z-30 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-white font-black animate-pulse text-lg tracking-tight">{status}</p>
                    <p className="text-white/50 text-xs mt-2 uppercase tracking-[0.2em]">Đang sử dụng Gemini AI</p>
                </div>
            )}

            <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="space-y-2">
                    <label className="text-[10px] font-black text-[var(--text-tertiary)] uppercase tracking-wider">Lưới 3x3 Gốc</label>
                    <div 
                        className="aspect-video bg-black/20 rounded-lg border border-[var(--border-2)] overflow-hidden cursor-pointer group relative shadow-inner"
                        onClick={() => grid && setFullscreen(grid)}
                    >
                        {grid ? <img src={grid} className="w-full h-full object-contain" alt="Grid"/> : <div className="h-full flex items-center justify-center text-[var(--text-tertiary)] text-[10px] italic">Chờ khởi tạo...</div>}
                        {grid && <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><Icon name="arrows-expand" className="w-6 h-6 text-white"/></div>}
                    </div>
                </div>
                <div className="space-y-2">
                    <label className="text-[10px] font-black text-[var(--text-tertiary)] uppercase tracking-wider">Lưới Đã Đánh Số</label>
                    <div 
                        className="aspect-video bg-black/20 rounded-lg border border-[var(--border-2)] overflow-hidden cursor-pointer group relative shadow-inner"
                        onClick={() => numbered && setFullscreen(numbered)}
                    >
                        {numbered ? <img src={numbered} className="w-full h-full object-contain" alt="Numbered"/> : <div className="h-full flex items-center justify-center text-[var(--text-tertiary)] text-[10px] italic">Chờ đánh số...</div>}
                        {numbered && <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><Icon name="arrows-expand" className="w-6 h-6 text-white"/></div>}
                    </div>
                </div>
            </div>

            <div className="flex-grow flex flex-col">
                <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Ảnh Trích Xuất Chất Lượng Cao</label>
                <div 
                    className="flex-grow min-h-[300px] bg-black/40 rounded-xl border-2 border-dashed border-[var(--border-2)] overflow-hidden cursor-pointer group relative flex items-center justify-center shadow-2xl"
                    onClick={() => final && setFullscreen(final)}
                >
                    {final ? (
                        <>
                            <img src={final} className="w-full h-full object-contain" alt="Final Result"/>
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <span className="bg-indigo-600 text-white px-6 py-2 rounded-full font-black text-xs shadow-xl uppercase">Xem Toàn Màn Hình</span>
                            </div>
                        </>
                    ) : (
                        <div className="text-center p-8 opacity-20">
                            <Icon name="photo" className="w-16 h-16 mx-auto mb-4" />
                            <p className="text-sm font-bold uppercase tracking-widest">Kết quả cuối cùng sẽ hiện tại đây</p>
                        </div>
                    )}
                </div>
            </div>

            {fullscreen && (
                <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 md:p-12" onClick={() => setFullscreen(null)}>
                    <img src={fullscreen} className="max-w-full max-h-full rounded-lg shadow-2xl border border-white/5 border-solid" alt="Fullscreen"/>
                    <button className="absolute top-6 right-6 text-white bg-white/10 hover:bg-white/20 p-3 rounded-full backdrop-blur-md transition-all border border-white/10">
                        <Icon name="x-mark" className="w-8 h-8" />
                    </button>
                </div>
            )}
        </div>
    );
};
