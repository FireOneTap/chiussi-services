export default function FAQ({ items }: { items: { question: string; answer: string }[] }) {
  return <div className="faq-list">{items.map((item, index) => <details className="faq-item" key={item.question}><summary><span className="faq-index">0{index + 1}</span><span>{item.question}</span><span className="faq-toggle" aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}</div>
}
