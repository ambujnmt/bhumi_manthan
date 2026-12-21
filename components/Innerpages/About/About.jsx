import Image from "next/image";
import NextLink from "next/link";
import React, { useEffect, useState } from "react";
import { FiCheck, FiClock, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import { getAbout, getFooter } from "../../../utils/fetchApi";
import { mergeFooter } from "../../../utils/footerDefaults";
import { ABOUT_DEFAULT_IMAGE, ABOUT_ICONS, mergeAbout } from "../../../utils/aboutDefaults";

// "**word**" -> bold
const withBold = (text) =>
    text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
        index % 2 ? <strong key={index} className="text-[var(--text-color1)]">{part}</strong> : part
    );

const IMAGE_ALT = "Buyers, sellers, brokers and builders brought together by Bhumi Manthan";

// Photos of the cards, in order (card 4 starts again from the first)
const CARD_IMAGES = ["/assets/img/dropdown-img1.png", "/assets/img/prop-2.png", "/assets/img/pro-4.png"];

const primaryButton =
    "inline-flex items-center justify-center rounded-xl bg-[var(--primary-color)] px-7 py-[14px] text-[15px] font-semibold text-white no-underline transition-colors hover:bg-[#d96818] hover:text-white";

const ghostButton =
    "inline-flex items-center justify-center rounded-xl px-7 py-[14px] text-[15px] font-semibold text-white no-underline ring-1 ring-inset ring-white/40 transition-colors hover:bg-white/10 hover:text-white";

const headingClass =
    "mb-0 text-balance text-[30px] font-extrabold leading-tight tracking-tight text-[var(--secondary-color)] sm:text-[42px]";

/**
 * initialAbout: saved text from getStaticProps (null = not saved, undefined = load in browser)
 */
export default function About({ initialAbout }) {
    const [about, setAbout] = useState(() => mergeAbout(initialAbout));

    useEffect(() => {
        if (initialAbout !== undefined) {
            setAbout(mergeAbout(initialAbout));
            return;
        }

        getAbout()
            .then((res) => setAbout(mergeAbout(res?.data?.about)))
            .catch((error) => console.error("Failed to fetch about page:", error));
    }, [initialAbout]);

    // Contact details (+ intro when About Us has none): Admin -> Site Settings -> Footer
    const [footer, setFooter] = useState(() => mergeFooter(null));

    useEffect(() => {
        getFooter()
            .then((res) => setFooter(mergeFooter(res?.data?.footer)))
            .catch((error) => console.error("Failed to fetch footer:", error));
    }, []);

    const intro = about.intro || footer.about_text;
    const storyParagraphs = about.story_text.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean);
    const { address, phone, email, hours } = footer.contact || {};
    const contacts = [
        { label: "Address", value: address, icon: FiMapPin },
        { label: "Phone", value: phone, icon: FiPhone, href: `tel:${String(phone || "").replace(/[^\d+]/g, "")}` },
        { label: "Email", value: email, icon: FiMail, href: `mailto:${email}` },
        { label: "Office hours", value: hours, icon: FiClock },
    ].filter((item) => item.value);

    return (
        <div className="overflow-hidden bg-white">
            {/* Hero: centred text on navy, banner overlaps the white section below */}
            <section className="relative bg-[var(--secondary-color)]">
                <div className="absolute inset-x-0 bottom-0 h-[50px] bg-white sm:h-[90px] lg:h-[130px]" />

                <div className="container relative pt-8 text-center sm:pt-10">
                    <h1 className="mx-auto mb-0 max-w-[1120px] text-balance text-[34px] font-extrabold leading-[1.12] tracking-tight text-white sm:text-[46px] xl:text-[56px]">
                        {about.heading}{" "}
                        <span className="text-[#F68B3C]">{about.heading_highlight}</span>
                    </h1>
                    {intro && (
                        <p className="mx-auto mb-0 mt-[14px] max-w-[720px] text-pretty text-base leading-7 text-white/80 sm:text-[17px]">{intro}</p>
                    )}
                    <div className="mt-[22px] flex flex-wrap justify-center gap-[12px]">
                        <NextLink href="/web/property/searchProperties" className={primaryButton}>
                            Explore Properties
                        </NextLink>
                        <NextLink href="/user/cms/contactUs" className={ghostButton}>
                            Contact Us
                        </NextLink>
                    </div>

                    <div className="mt-7 overflow-hidden rounded-2xl ring-4 ring-white sm:mt-8 sm:rounded-[24px] sm:ring-[6px]">
                        {about.image ? (
                            // Admin uploads come from the API host: plain img (next/image allows only listed hosts)
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={about.image} alt={IMAGE_ALT} fetchPriority="high" className="block h-auto w-full" />
                        ) : (
                            <Image
                                src={ABOUT_DEFAULT_IMAGE}
                                alt={IMAGE_ALT}
                                width={1922}
                                height={818}
                                priority
                                sizes="(max-width: 1320px) 100vw, 1320px"
                                className="block h-auto w-full"
                            />
                        )}
                    </div>
                </div>
            </section>

            {/* Story */}
            {(about.story_title || storyParagraphs.length > 0) && (
                <section className="container grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
                    <div className="relative mx-auto w-full max-w-[440px] pb-8 pr-8 sm:pb-10 sm:pr-12">
                        <div className="relative aspect-[5/4] overflow-hidden rounded-[24px]">
                            <Image src="/assets/img/property-img.png" alt="" fill sizes="(max-width: 1024px) 90vw, 460px" className="object-cover" />
                        </div>
                        <div className="absolute bottom-0 right-0 aspect-[5/4] w-[50%] overflow-hidden rounded-[24px] ring-8 ring-white">
                            <Image src="/assets/img/prop-9.png" alt="" fill sizes="280px" className="object-cover" />
                        </div>
                    </div>

                    <div>
                        <h2 className={headingClass}>{about.story_title}</h2>
                        {/* First paragraph is the lead */}
                        {storyParagraphs.map((text, index) => (
                            <p
                                key={index}
                                className={`mb-0 whitespace-pre-line ${
                                    index === 0
                                        ? "mt-[16px] text-lg leading-[1.6] text-[#3B4663] sm:text-[21px]"
                                        : "mt-[14px] text-base leading-[1.7] text-[var(--text-color2)]"
                                }`}
                            >
                                {withBold(text)}
                            </p>
                        ))}
                    </div>
                </section>
            )}

            {/* Cards */}
            {about.cards.length > 0 && (
                <section className="bg-[#FFF4EA] py-10 sm:py-14">
                    <div className="container">
                        <h2 className={`${headingClass} mx-auto max-w-3xl text-center`}>{about.cards_title}</h2>

                        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {about.cards.map(({ title, text, points, link_label, link_href }, index) => (
                                <article key={index} className="group flex flex-col overflow-hidden rounded-[24px] md:max-lg:[&:last-child:nth-child(odd)]:col-span-2 bg-white shadow-[0_10px_34px_-18px_rgba(0,23,55,0.35)]">
                                    <div className="relative h-[190px] overflow-hidden">
                                        <Image
                                            src={CARD_IMAGES[index % CARD_IMAGES.length]}
                                            alt=""
                                            fill
                                            sizes="(max-width: 768px) 100vw, 420px"
                                            className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                                        />
                                    </div>
                                    <div className="flex flex-1 flex-col p-6">
                                        <h3 className="mb-0 text-[23px] font-extrabold tracking-tight text-[var(--secondary-color)]">{title}</h3>
                                        {text && <p className="mb-0 mt-2 text-[15px] leading-6 text-[var(--text-color2)]">{text}</p>}
                                        {points?.length > 0 && (
                                            <ul className="mb-0 mt-[16px] list-none space-y-[8px] !pl-0">
                                                {points.map((point, i) => (
                                                    <li key={i} className="flex items-start gap-[10px] text-[15px] leading-6 text-[var(--text-color1)]">
                                                        <FiCheck size={18} strokeWidth={3} className="mt-[3px] shrink-0 text-[var(--primary-color)]" aria-hidden="true" />
                                                        {point}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        {link_label && link_href && (
                                            <div className="mt-auto pt-6">
                                                <NextLink
                                                    href={link_href}
                                                    className="flex items-center justify-center rounded-xl bg-[var(--secondary-color)] px-6 py-[13px] text-sm font-semibold text-white no-underline transition-colors hover:bg-[var(--primary-color)] hover:text-white"
                                                >
                                                    {link_label}
                                                </NextLink>
                                            </div>
                                        )}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Features: tall photo with the heading, list beside it */}
            {about.features.length > 0 && (
                <section className="container grid gap-8 py-10 sm:py-14 lg:grid-cols-[0.75fr_1.25fr] lg:gap-12">
                    <div className="relative flex min-h-[200px] items-end overflow-hidden rounded-[24px] sm:min-h-[240px]">
                        <Image src="/assets/img/city-1.png" alt="" fill sizes="(max-width: 1024px) 100vw, 540px" className="object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#001737] via-[#001737]/45 to-transparent" />
                        <h2 className="relative mb-0 text-balance p-6 text-[30px] font-extrabold leading-tight tracking-tight text-white sm:p-8 sm:text-[40px]">
                            {about.features_title}
                        </h2>
                    </div>

                    <div className="grid content-center gap-x-8 gap-y-7 sm:grid-cols-2">
                        {about.features.map(({ title, text, icon }, index) => {
                            const Icon = (ABOUT_ICONS[icon] || ABOUT_ICONS.home).Icon;

                            return (
                                <div key={index} className="flex gap-[16px]">
                                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary-color)] text-white" aria-hidden="true">
                                        <Icon size={21} />
                                    </span>
                                    <div>
                                        <h3 className="mb-0 text-lg font-bold text-[var(--text-color1)]">{title}</h3>
                                        <p className="mb-0 mt-[4px] text-[15px] leading-6 text-[var(--text-color2)]">{text}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Steps: numbers joined by a line (down on phone, across on desktop) */}
            {about.steps.length > 0 && (
                <section className="bg-[#EEF2FB] py-10 sm:py-14">
                    <div className="container">
                        <h2 className={`${headingClass} lg:text-center`}>{about.steps_title}</h2>
                        <ol
                            className="mb-0 mt-8 grid list-none !pl-0 lg:gap-y-8 lg:[grid-template-columns:repeat(var(--steps),minmax(0,1fr))]"
                            style={{ "--steps": Math.min(about.steps.length, 4) }}
                        >
                            {about.steps.map(({ title, text }, index) => {
                                const isLast = index === about.steps.length - 1;
                                const isRowEnd = isLast || index % 4 === 3;

                                return (
                                    <li key={index} className={`relative flex gap-[20px] lg:block lg:px-[16px] lg:pb-0 lg:text-center ${isLast ? "" : "pb-6"}`}>
                                        {!isLast && <span className="absolute bottom-0 left-[27px] top-[56px] w-[2px] bg-[#C3CEEB] lg:hidden" />}
                                        {!isRowEnd && <span className="absolute left-[calc(50%+28px)] top-[27px] hidden h-[2px] w-[calc(100%-56px)] bg-[#C3CEEB] lg:block" />}
                                        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--text-color3)] text-xl font-extrabold text-white lg:mx-auto">
                                            {index + 1}
                                        </span>
                                        <div className="pt-[4px] lg:pt-[14px]">
                                            <h3 className="mb-0 text-xl font-bold text-[var(--secondary-color)]">{title}</h3>
                                            <p className="mb-0 mt-[6px] text-[15px] leading-6 text-[#55647F] lg:mx-auto lg:max-w-[230px]">{text}</p>
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                </section>
            )}

            {/* Contact */}
            <section className="container py-10 sm:py-14">
                <div className="relative overflow-hidden rounded-[28px] bg-[var(--secondary-color)]">
                    <Image src="/assets/img/city-7.png" alt="" fill sizes="(max-width: 1320px) 100vw, 1320px" className="object-cover" />
                    <div className="absolute inset-0 bg-[#001737]/80 lg:bg-transparent lg:bg-gradient-to-r lg:from-[#001737] lg:via-[#001737]/85 lg:to-[#001737]/45" />

                    <div className="relative grid items-center gap-7 p-6 sm:p-9 lg:grid-cols-2 lg:gap-12 lg:p-10">
                        <div>
                            <h2 className="mb-0 text-balance text-[32px] font-extrabold leading-tight tracking-tight text-white sm:text-[46px]">{about.contact_title}</h2>
                            {about.contact_text && <p className="mb-0 mt-[10px] max-w-md text-[17px] leading-7 text-white/85">{about.contact_text}</p>}
                            <NextLink href="/user/cms/contactUs" className={`${primaryButton} mt-6`}>
                                Send a Message
                            </NextLink>
                        </div>

                        {contacts.length > 0 && (
                            <dl className="mb-0 grid gap-6 rounded-[20px] bg-white p-6 sm:grid-cols-2 sm:p-7">
                                {contacts.map(({ label, value, icon: Icon, href }) => (
                                    <div key={label} className="flex min-w-0 gap-[16px]">
                                        <Icon size={21} className="mt-[3px] shrink-0 text-[var(--primary-color)]" aria-hidden="true" />
                                        <div className="min-w-0">
                                            <dt className="text-sm font-medium text-[var(--text-color2)]">{label}</dt>
                                            <dd className="mb-0 mt-[2px] break-words text-base font-semibold leading-6 text-[var(--text-color1)]">
                                                {href ? (
                                                    <a href={href} className="text-[var(--text-color1)] no-underline hover:text-[var(--primary-color)]">{value}</a>
                                                ) : (
                                                    value
                                                )}
                                            </dd>
                                        </div>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
}
