export default function AboutPage() {
    return (
        <div className="max-w-3xl mx-auto mt-16 p-12 bg-paper-white rounded-[3rem] shadow-cozy border-4 border-lavender-milk mb-12">
            <h1 className="text-5xl font-heading text-cozy-charcoal mb-10 text-center">Manifesto</h1>

            <div className="space-y-8 text-xl text-cozy-charcoal leading-relaxed">
                <p>
                    DreamBees v9 is a reaction to the modern internet. It is a space designed to resist the algorithmically-driven, infinite-scroll patterns that prioritize engagement over meaning.
                </p>

                <p>
                    We believe in <strong className="text-cloud-pink">human-scale performance</strong>. We believe in <strong className="text-cloud-pink">file ownership</strong>. We believe that a video should be a page, not a piece of content in a chain.
                </p>

                <blockquote className="border-l-8 border-soft-sky-blue pl-8 my-12 italic font-heading text-2xl text-cozy-charcoal">
                    &quot;Technical simplicity is not a shortcut — it is the core feature.&quot;
                </blockquote>

                <p>
                    Our constraints are non-negotiable:
                </p>

                <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 list-none">
                    {[
                        "No infinite scroll",
                        "No autoplay chains",
                        "No algorithmic feed",
                        "No auto-upload",
                        "Finite attention focus"
                    ].map((item, i) => (
                        <li key={i} className="bg-warm-cream p-4 rounded-2xl flex items-center gap-3 font-bold border-2 border-transparent hover:border-cloud-pink transition-colors">
                            <span className="text-2xl text-cloud-pink">🐾</span> {item}
                        </li>
                    ))}
                </ul>

                <p className="pt-12 text-sm text-dusty-gray font-medium text-center">
                    DreamBees v9.0.0 &bull; Built for the creators, not the consumers.
                </p>
            </div>
        </div>
    );
}
