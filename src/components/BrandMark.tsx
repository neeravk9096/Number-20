export function BrandCrest({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <polygon
        points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
        stroke="#D4AF37"
        strokeWidth="1.75"
        fill="#161024"
      />
      <polygon
        points="24,8 37.5,15.8 37.5,32.2 24,40 10.5,32.2 10.5,15.8"
        stroke="#8B5CF6"
        strokeWidth="1"
        strokeOpacity="0.65"
      />
      <text
        x="24"
        y="30"
        textAnchor="middle"
        fill="#F5DF96"
        fontFamily="Cinzel, Georgia, serif"
        fontSize="16"
        fontWeight="700"
        letterSpacing="0.5"
      >
        20
      </text>
    </svg>
  );
}

export function TitleLockupSvg() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3.5">
        <BrandCrest className="w-14 h-14 shrink-0" />
        <svg
          viewBox="0 0 360 72"
          className="w-64 sm:w-80 md:w-96 h-auto"
          role="img"
          aria-label="NUMBER 20"
        >
          <text
            x="0"
            y="50"
            fill="#F5DF96"
            fontFamily="Cinzel, Georgia, serif"
            fontSize="48"
            fontWeight="700"
            letterSpacing="4"
          >
            NUMBER 20
          </text>
          <line x1="0" y1="63" x2="210" y2="63" stroke="#D4AF37" strokeOpacity="0.6" strokeWidth="1.5" />
          <line x1="220" y1="63" x2="288" y2="63" stroke="#8B5CF6" strokeOpacity="0.7" strokeWidth="1.5" />
        </svg>
      </div>
      <p className="text-base sm:text-lg text-[#D5CEE3] tracking-[0.22em] font-medium">
        Predict. Play. Score.
      </p>
    </div>
  );
}
