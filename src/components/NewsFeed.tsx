"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

const categories = ["All", "Politics", "Sports", "Assam", "National", "International", "Entertainment", "Technology", "Business", "Health", "Science", "Environment", "Government", "Employment"];

type Story = {
  category: string;
  title: string;
  excerpt: string;
  content: string;
  image: string;
  time: string;
  type: string;
  link: string;
};

const fallbackStories: Story[] = [
  { category: "Assam", title: "Learning, culture and community in Assam", excerpt: "Stories from our schools, neighbourhoods and learning spaces.", content: "", image: "/images/Prayas/prayas2.jpeg", time: "PACB stories", type: "Community", link: "#about-us" },
  { category: "Schools", title: "A learning community growing together", excerpt: "Discover the people and programs shaping education across our school network.", content: "", image: "/images/SCHOOLS/home.jpeg", time: "School life", type: "Schools", link: "#schools" },
  { category: "Entertainment", title: "Annual Function Highlights", excerpt: "Celebrate the performances, creativity and joyful moments of our annual function.", content: "", image: "/images/Prayas/PRAYAS%20BOOK%20RALLY.jpeg", time: "From our archive", type: "Video", link: "#news" },
  { category: "Science", title: "Curiosity belongs in every classroom", excerpt: "Meet a community where learners are encouraged to ask questions and explore.", content: "", image: "/images/SCHOOLS/s1s.png", time: "Learning", type: "Education", link: "#schools" },
];

function youtubeEmbed(url: string) {
  try {
    const parsed = new URL(url);
    const id = parsed.hostname === "youtu.be"
      ? parsed.pathname.slice(1)
      : parsed.hostname.endsWith("youtube.com")
        ? parsed.searchParams.get("v") ?? parsed.pathname.match(/\/embed\/([^/]+)/)?.[1] ?? ""
        : "";
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : "";
  } catch {
    return "";
  }
}

export default function NewsFeed() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [stories, setStories] = useState<Story[]>(fallbackStories);

  useEffect(() => {
    let active = true;
    fetch("/api/news")
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (active && Array.isArray(data.news) && data.news.length) {
          setStories(data.news.map((item: Record<string, string>) => ({
            category: item.category || "Assam",
            title: item.title,
            excerpt: item.description,
            content: item.content || "",
            image: item.image || "/images/Prayas/prayas2.jpeg",
            time: item.date,
            type: item.label || "News",
            link: item.link || "",
          })));
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const visibleStories = useMemo(() => {
    if (activeCategory === "All") return stories.slice(0, 4);
    return stories.filter((story) => story.category.toLowerCase() === activeCategory.toLowerCase() || story.category === "All").slice(0, 4);
  }, [activeCategory, stories]);

  return (
    <section className="pac-news" id="news">
      <div className="pac-container">
        <div className="pac-section-heading pac-news-heading">
          <div><p className="pac-kicker">Stories that connect us</p><h2>News, ideas <em>&amp; community.</em></h2></div>
          <p>News, videos, and school updates from Prayas Adhyayan Chakra.</p>
        </div>
        <nav className="pac-news-categories" aria-label="Filter news by category">
          {categories.map((category) => (
            <button type="button" className={activeCategory === category ? "active" : ""} key={category} onClick={() => setActiveCategory(category)} aria-pressed={activeCategory === category}>
              {category}
            </button>
          ))}
        </nav>
        {visibleStories.length ? (
          <div className="pac-news-grid">
            {visibleStories.map((story, index) => {
              const video = youtubeEmbed(story.link);
              const imageSource = story.image.startsWith("/") || story.image.startsWith("https://") || story.image.startsWith("http://") ? story.image : "/images/Prayas/prayas2.jpeg";
              return (
                <article className="pac-news-card" key={`${story.title}-${index}`}>
                  <div className="pac-news-media">
                    {video ? (
                      <iframe src={video} title={story.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
                    ) : (
                      <a href={story.link || "#news"} target={story.link.startsWith("http") ? "_blank" : undefined} rel={story.link.startsWith("http") ? "noreferrer" : undefined} aria-label={`Open ${story.title}`}>
                        <Image src={imageSource} alt="" fill sizes="(max-width: 760px) 100vw, 50vw" unoptimized={imageSource.startsWith("http")} />
                      </a>
                    )}
                    <span className="pac-news-tag">{story.type}</span>
                  </div>
                  <div className="pac-news-copy">
                    <div className="pac-news-meta"><span>{story.category}</span><span>{story.time}</span></div>
                    <h3>{story.title}</h3>
                    <p>{story.excerpt}</p>
                    {story.content && <details className="pac-news-more"><summary><span className="pac-news-more-closed">Read story</span><span className="pac-news-more-open">Show less</span><span>↗</span></summary><p>{story.content}</p></details>}
                    {story.link && !video && <a className="pac-news-link" href={story.link} target={story.link.startsWith("http") ? "_blank" : undefined} rel={story.link.startsWith("http") ? "noreferrer" : undefined}>Read more <span>↗</span></a>}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="pac-news-empty"><strong>No stories in {activeCategory} yet.</strong><p>Choose another category to explore PACB updates.</p></div>
        )}
        <div className="pac-news-footer"><span>Showing {visibleStories.length} {visibleStories.length === 1 ? "story" : "stories"}</span><a href="/login">News contributors <span>↗</span></a></div>
      </div>
    </section>
  );
}
