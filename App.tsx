import React, { useState } from 'react';
import { FileWithPreview, ShotConfig, GenerationResult } from './types';
import { DEFAULT_SHOTS } from './constants';
import { generateStoryboardPrompt } from './services/geminiService';
import ImageUploader from './components/ImageUploader';
import GridConfigurator from './components/GridConfigurator';
import OutputDisplay from './components/OutputDisplay';
import { Clapperboard, Sparkles } from 'lucide-react';

const App: React.FC = () => {
  const [images, setImages] = useState<FileWithPreview[]>([]);
  const [shotConfigs, setShotConfigs] = useState<ShotConfig[]>(
    DEFAULT_SHOTS.map((type, index) => ({ id: index + 1, type }))
  );
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (images.length === 0) {
      setError("Please upload at least one reference image.");
      return;
    }
    
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const generatedData = await generateStoryboardPrompt(images, shotConfigs);
      setResult(generatedData);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateShotType = (id: number, newType: string) => {
    setShotConfigs((prev) => 
      prev.map((shot) => shot.id === id ? { ...shot, type: newType } : shot)
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-indigo-950/20 text-gray-100 font-sans selection:bg-indigo-500/30">
      <div className="max-w-7xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center p-3 bg-indigo-500/10 rounded-2xl mb-4 border border-indigo-500/20 shadow-lg shadow-indigo-900/20">
            <Clapperboard className="w-8 h-8 text-indigo-400" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white via-indigo-200 to-indigo-400 tracking-tight mb-3">
            StoryGrid AI
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto">
            Upload reference images to reverse-engineer prompts and generate cohesive 3x3 grid prompts with customizable camera angles and multi-language support.
          </p>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8">
          
          {/* Left Column: Inputs (Smaller width on large screens) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-gray-900/50 backdrop-blur-sm border border-gray-800 p-6 rounded-2xl shadow-xl">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-4">1. Reference Image</h2>
              <ImageUploader images={images} setImages={setImages} />
              
              <div className="my-6 border-t border-gray-800"></div>
              
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-4">2. Configuration</h2>
              <GridConfigurator 
                configs={shotConfigs} 
                setConfigs={setShotConfigs} 
                aspectRatio={aspectRatio}
                setAspectRatio={setAspectRatio}
              />
              
              <button
                onClick={handleGenerate}
                disabled={isLoading}
                className={`w-full py-4 mt-2 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2
                  ${isLoading 
                    ? 'bg-gray-800 cursor-not-allowed opacity-70' 
                    : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 hover:shadow-indigo-500/25 active:scale-[0.98]'
                  }`}
              >
                {isLoading ? (
                  <>Processing...</>
                ) : (
                  <>
                    <Sparkles size={20} />
                    Generate Prompt
                  </>
                )}
              </button>
              
              {error && (
                <div className="mt-4 p-3 bg-red-900/20 border border-red-800/50 rounded-lg text-red-300 text-sm text-center">
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Output (Larger width) */}
          <div className="lg:col-span-8 flex flex-col">
            <div className="bg-gray-900/50 backdrop-blur-sm border border-gray-800 p-6 rounded-2xl shadow-xl h-full min-h-[600px]">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-4">3. Generated Prompt</h2>
              {result || isLoading ? (
                <OutputDisplay 
                  result={result} 
                  isLoading={isLoading} 
                  shotConfigs={shotConfigs}
                  onUpdateShotType={handleUpdateShotType}
                  referenceImages={images}
                  aspectRatio={aspectRatio}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-60">
                  <div className="grid grid-cols-3 gap-2 opacity-30 mb-4">
                    {[...Array(9)].map((_, i) => (
                      <div key={i} className="w-12 h-12 border border-gray-400 rounded-md"></div>
                    ))}
                  </div>
                  <p>Ready to generate</p>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <footer className="mt-16 text-center text-gray-600 text-sm">
          <p>Powered by Google Gemini 3.0 Pro</p>
        </footer>
      </div>
    </div>
  );
};

export default App;