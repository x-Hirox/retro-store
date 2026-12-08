import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ARCADE_GAMES_FALLBACK,
  mapArcadeDoc,
  type ArcadeGame,
} from "../data/arcadeGames";
import { getArcadeGames } from "../services/contentService";
import { useLang } from "../i18n/LanguageContext";
import HoloCard from "./HoloCard";

type Props = { mode?: "link" | "play" };

export default function GameCovers({ mode = "play" }: Props) {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [games, setGames] = useState<ArcadeGame[]>(
    ARCADE_GAMES_FALLBACK.filter((g) => g.enabled !== false),
  );
  const [playing, setPlaying] = useState<ArcadeGame | null>(null);

  useEffect(() => {
    let cancelled = false;
    getArcadeGames()
      .then((docs) => {
        if (cancelled) return;
        const mapped = docs
          .filter((doc) => doc.enabled !== false)
          .map(mapArcadeDoc);
        if (mapped.length) setGames(mapped);
      })
      .catch(() => {
        /* keep fallback */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (mode !== "play") return;
    const open = params.get("open");
    if (!open) return;
    const game = games.find((g) => g.id === open);
    if (game) setPlaying(game);
  }, [mode, params, games]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = playing ? "hidden" : prev;
    return () => {
      document.body.style.overflow = prev;
    };
  }, [playing]);

  const src = playing?.playUrl || "";

  const onCover = (game: ArcadeGame) => {
    if (mode === "link") navigate(`/play?open=${encodeURIComponent(game.id)}`);
    else setPlaying(game);
  };

  return (
    <section className={`home-games ${mode === "play" ? "home-games-page" : ""}`}>
      <div className="home-games-head">
        <p className="arcade-kicker">{t("arcadeKicker")}</p>
        <h2 className="home-games-title">{t("games")}</h2>
        <p className="home-games-note">{t("legalNote")}</p>
      </div>
      <div className="home-games-grid">
        {games.map((game) => (
          <HoloCard
            key={game.id}
            className="glow-cover"
            style={{ background: game.poster }}
            onClick={() => onCover(game)}
          >
            <span className="glow-cover-art">
              {game.coverUrl ? (
                <img src={game.coverUrl} alt={game.title} />
              ) : (
                <span className="glow-cover-fallback">{game.title}</span>
              )}
            </span>
            <span className="glow-cover-meta">
              <em>{game.platform}</em>
              <span className="arcade-badge mini">FREE PLAY</span>
              <strong>{game.title}</strong>
              {game.author ? (
                <span className="glow-cover-credits">{game.author}</span>
              ) : null}
              <span className="glow-cover-blurb">{game.desc[lang]}</span>
            </span>
          </HoloCard>
        ))}
      </div>

      {playing && (
        <div className="arcade-player">
          <div className="arcade-player-bar">
            <div className="arcade-player-titles">
              <strong>
                {playing.title} · {playing.platform}
              </strong>
              <span className="arcade-credits">
                {playing.author ? (
                  <>
                    {t("arcadeCredits")}: {playing.author}
                  </>
                ) : null}
                {playing.license ? ` · ${playing.license}` : ""}
                {playing.sourceUrl ? (
                  <>
                    {" · "}
                    <a href={playing.sourceUrl} target="_blank" rel="noreferrer">
                      {t("arcadeSource")}
                    </a>
                  </>
                ) : null}
              </span>
              <span className="arcade-player-desc">{playing.desc[lang]}</span>
            </div>
            <span className="arcade-hint">{playing.hint || t("arcadeHint")}</span>
            <button
              type="button"
              className="arcade-fs"
              onClick={() => {
                const box = document.querySelector(".arcade-player");
                if (!box) return;
                if (document.fullscreenElement) void document.exitFullscreen();
                else void (box as HTMLElement).requestFullscreen?.();
              }}
            >
              FULL
            </button>
            <button type="button" onClick={() => setPlaying(null)}>
              {t("close")}
            </button>
          </div>
          <div className="arcade-crt-glass">
            {src ? (
              <iframe
                title={playing.title}
                src={src}
                allow="autoplay; fullscreen; gamepad; gyroscope; accelerometer"
                allowFullScreen
              />
            ) : (
              <p className="arcade-player-desc" style={{ padding: 24 }}>
                Play URL არ არის მითითებული.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
