export default function SizePicker({ sizes, value, onChange, dark }: { sizes: string[]; value: string; onChange: (s: string) => void; dark?: boolean }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
      {sizes.map((s) => {
        const on = s === value;
        return (
          <button
            key={s}
            onClick={() => onChange(s)}
            className={`h-12 rounded-xl text-sm font-semibold border transition-all ${
              on
                ? dark
                  ? "bg-ivory text-burgundy-900 border-ivory"
                  : "bg-burgundy text-ivory border-burgundy"
                : dark
                  ? "border-ivory/25 hover:border-ivory/70"
                  : "border-black/15 hover:border-black/50 bg-white"
            }`}
          >
            {s}
          </button>
        );
      })}
    </div>
  );
}
