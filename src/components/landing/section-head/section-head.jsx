// The title and lead every landing section opens with. No eyebrow above the title: the heading
// already says what the section is.
export default function SectionHead({ id, title, body, className = '' }) {
  return (
    <div className={`max-w-2xl ${className}`}>
      <h2 id={id} className="lp-reveal font-pixel text-[2rem] leading-[1.06] text-(--lp-text) sm:text-[2.6rem] lg:text-[3rem]">
        {title}
      </h2>
      {body && <p className="lp-reveal mt-4 max-w-[56ch] text-[17px] leading-relaxed text-(--lp-muted)" style={{ '--i': 1 }}>{body}</p>}
    </div>
  )
}

// The page column: 1200px wide with a 16px gutter on phones.
export const WRAP = 'mx-auto w-full max-w-[1248px] px-4 sm:px-6'
