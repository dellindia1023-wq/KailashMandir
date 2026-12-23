interface NorthIndianChartSvgProps {
  lagnaIndex: number; // 0..11
  houses: Record<number, string[]>;
}

/**
 * Coordinates (x, y) inside 400x400 North Indian Diamond Chart for Houses 1..12
 * Plus approximate placement for the Rashi numeral in each house.
 */
const HOUSE_COORDS: Record<number, { px: number; py: number; rx: number; ry: number }> = {
  1: { px: 200, py: 100, rx: 200, ry: 170 },
  2: { px: 100, py: 44, rx: 100, ry: 82 },
  3: { px: 42, py: 100, rx: 82, ry: 100 },
  4: { px: 100, py: 200, rx: 170, ry: 200 },
  5: { px: 42, py: 300, rx: 82, ry: 300 },
  6: { px: 100, py: 356, rx: 100, ry: 320 },
  7: { px: 200, py: 300, rx: 200, ry: 234 },
  8: { px: 300, py: 356, rx: 300, ry: 320 },
  9: { px: 358, py: 300, rx: 318, ry: 300 },
  10: { px: 300, py: 200, rx: 232, ry: 200 },
  11: { px: 358, py: 100, rx: 318, ry: 100 },
  12: { px: 300, py: 44, rx: 300, ry: 82 },
};

export const NorthIndianChartSvg = ({ lagnaIndex, houses }: NorthIndianChartSvgProps) => {
  return (
    <div className="w-full max-w-[380px] mx-auto rounded-2xl border-2 border-gold/55 bg-gradient-to-br from-[#2e0910] via-[#411014] to-[#1e0609] p-3 shadow-2xl">
      <svg
        viewBox="0 0 400 400"
        className="w-full h-auto select-none"
        role="img"
        aria-label="North Indian Vedic Lagna Kundli Diamond Chart"
      >
        {/* Outer Golden Border */}
        <rect
          x="6"
          y="6"
          width="388"
          height="388"
          rx="10"
          fill="rgba(26, 6, 8, 0.72)"
          stroke="#f59e0b"
          strokeWidth="3"
        />
        {/* Corner-to-Corner Diagonals */}
        <line x1="6" y1="6" x2="394" y2="394" stroke="#fbbf24" strokeWidth="1.8" strokeOpacity="0.85" />
        <line x1="394" y1="6" x2="6" y2="394" stroke="#fbbf24" strokeWidth="1.8" strokeOpacity="0.85" />
        {/* Inner North-Indian Diamond */}
        <polygon
          points="200,6 394,200 200,394 6,200"
          fill="none"
          stroke="#fde68a"
          strokeWidth="2.2"
          strokeOpacity="0.9"
        />

        {/* 12 Houses Rashi Numbers + Planets */}
        {Array.from({ length: 12 }).map((_, idx) => {
          const houseNum = idx + 1;
          const rashiNum = ((lagnaIndex + idx) % 12) + 1;
          const coord = HOUSE_COORDS[houseNum];
          const planetList = houses[houseNum] || [];
          const shortLabels = planetList.map((p) => p.split(" ")[0]);

          return (
            <g key={`house-${houseNum}`}>
              <text
                x={coord.rx}
                y={coord.ry}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#fbbf24"
                fontSize="11"
                fontWeight="700"
                opacity="0.82"
              >
                {rashiNum}
              </text>

              {houseNum === 1 && (
                <text
                  x={coord.px}
                  y={coord.py - 28}
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="10"
                  fontWeight="800"
                >
                  LAGNA (लग्न)
                </text>
              )}

              {shortLabels.length > 0 && (
                <text
                  x={coord.px}
                  y={coord.py}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#ffffff"
                  fontSize={shortLabels.length >= 4 ? "10.5" : "12.5"}
                  fontWeight="700"
                >
                  {shortLabels.length <= 2 ? (
                    shortLabels.join(" ")
                  ) : (
                    <>
                      <tspan x={coord.px} dy="-7">
                        {shortLabels.slice(0, 2).join(" ")}
                      </tspan>
                      <tspan x={coord.px} dy="15">
                        {shortLabels.slice(2).join(" ")}
                      </tspan>
                    </>
                  )}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default NorthIndianChartSvg;
