'use client'

/** Card escuro da prova. Hover → certo / errado. */
export default function CardResposta({ card, status, onMarcar, compacto }) {
  const borda =
    status === 'verde' ? 'ring-2 ring-emerald-500' : status === 'vermelho' ? 'ring-2 ring-red-500' : 'ring-1 ring-[#3a2a1a]'
  return (
    <span className={`relative inline-flex align-middle mx-0.5 group ${compacto ? '' : 'my-0.5'}`}>
      <span
        className={`bg-[#4a2c1a] text-white px-2.5 py-1.5 min-w-[7.5rem] text-center shadow-sm ${borda}`}
        title={card.codigo}
      >
        <span className="block text-[11px] sm:text-xs font-bold uppercase leading-tight tracking-wide">{card.rotulo}</span>
        <span className="block text-[9px] opacity-80 mt-0.5 text-right font-mono">{card.codigo}</span>
      </span>
      <span className="pointer-events-none absolute -top-2 -right-2 flex gap-0.5 opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-10">
        <button
          type="button"
          aria-label="Correto"
          onClick={(e) => { e.stopPropagation(); onMarcar('verde') }}
          className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold shadow cursor-pointer hover:bg-emerald-500"
        >
          ✓
        </button>
        <button
          type="button"
          aria-label="Incorreto"
          onClick={(e) => { e.stopPropagation(); onMarcar('vermelho') }}
          className="w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold shadow cursor-pointer hover:bg-red-500"
        >
          ✕
        </button>
      </span>
    </span>
  )
}
