import React from "react";

export type GameMode = "collaborative" | "individual";

type ModeSelectProps = {
  deckName: string;
  onSelect: (mode: GameMode) => void;
  onBack: () => void;
};

export default function ModeSelect({ deckName, onSelect, onBack }: ModeSelectProps) {
  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-xl mx-auto">
        <button
          type="button"
          className="mb-6 px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm"
          onClick={onBack}
        >
          Back
        </button>
        <h1 className="text-3xl font-bold mb-2">{deckName}</h1>
        <p className="opacity-75 mb-8">Choose how you want to play.</p>

        <div className="flex flex-col gap-4">
          <button
            type="button"
            className="text-left p-5 rounded-xl bg-gray-800 hover:bg-gray-700 transition-colors border border-gray-700"
            onClick={() => onSelect("collaborative")}
          >
            <div className="font-semibold text-lg mb-1">Collaborative Med&apos;s Up</div>
            <div className="text-sm opacity-80">
              Disease name on the card; tilt to score — tilt down for yes, up for no. Optional
              review of symptoms, etiology, diagnostics, and treatment after each round.
            </div>
          </button>
          <button
            type="button"
            className="text-left p-5 rounded-xl bg-gray-800 hover:bg-gray-700 transition-colors border border-gray-700"
            onClick={() => onSelect("individual")}
          >
            <div className="font-semibold text-lg mb-1">Individual</div>
            <div className="text-sm opacity-80">
              High-yield clues on the card; say the disease out loud. Three-minute round; tilt to
              score, then see the answer.
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
