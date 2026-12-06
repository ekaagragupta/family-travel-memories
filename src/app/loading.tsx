export default function Loading() {
  return (
    <div className="min-h-screen bg-[#FDFBF7] px-4 sm:px-6 pt-24 max-w-7xl mx-auto space-y-8 animate-pulse">
      <div className="h-56 rounded-[32px] bg-[#F3ECE1]/80 border border-[#EADFD3]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-24 rounded-2xl bg-[#FAF5EE] border border-[#EADFD3]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-72 rounded-[26px] bg-white border border-[#EADFD3]"
          />
        ))}
      </div>
    </div>
  );
}
