"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import Ring from "../ui/Ring";
import styles from "./Header.module.css";
import QuickAddModal from "./QuickAddModal";

export default function Header({
  mode = "today",
  day, dateLabel,
  filter, setFilter,
  search, setSearch,
  completedCount, totalCount,
  onRefresh, syncing,
  activeProject,
  clients,
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchOpen, setSearchOpen]   = useState(false);
  const [hasFired, setHasFired] = useState(false);
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const ringRef = useRef(null);
  const [celebrando, setCelebrando] = useState(false);

  // Dia fechado: fogos saindo do anel de progresso, serpentinas dos dois cantos de baixo
  // por quase dois segundos e um aviso no meio da tela. Quem pede menos movimento no
  // sistema vê só o aviso.
  useEffect(() => {
    if (progressPercent === 100 && totalCount > 0 && !hasFired) {
      setHasFired(true);
      setCelebrando(true);
      const cores = ["#a78bfa", "#34d399", "#fbbf24", "#f472b6", "#ffffff"];
      const base = { colors: cores, disableForReducedMotion: true, zIndex: 9999 };
      const r = ringRef.current?.getBoundingClientRect();
      const origem = r
        ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight }
        : { x: 0.5, y: 0.3 };

      // Fogos do anel: estrelas em roda e, logo depois, uma chuva fina
      confetti({ ...base, particleCount: 60, spread: 360, startVelocity: 32, ticks: 90, scalar: 1.1, shapes: ["star"], origin: origem });
      setTimeout(() => confetti({ ...base, particleCount: 40, spread: 360, startVelocity: 20, ticks: 120, scalar: 0.8, origin: origem }), 220);

      // Serpentinas dos cantos
      const fim = Date.now() + 1800;
      const quadro = () => {
        confetti({ ...base, particleCount: 4, angle: 60, spread: 55, startVelocity: 55, origin: { x: 0, y: 0.95 } });
        confetti({ ...base, particleCount: 4, angle: 120, spread: 55, startVelocity: 55, origin: { x: 1, y: 0.95 } });
        if (Date.now() < fim) requestAnimationFrame(quadro);
      };
      quadro();
      // O aviso some sozinho no fim da própria animação (onAnimationEnd), e não por um
      // timer aqui: este efeito roda de novo quando hasFired muda, e a limpeza cancelaria o timer.
    } else if (progressPercent < 100) {
      setHasFired(false);
      setCelebrando(false);
    }
  }, [progressPercent, hasFired, totalCount]);

  return (
    <div className={styles.header}>

      {/* ── Topo: título + data | anel de progresso + nova tarefa ── */}
      <div className={styles.hero}>
        <div className={styles.heroLeft}>
          <span className={styles.eyebrow}>{day} · {dateLabel}</span>
          <h1 className={styles.title}>{mode === "tomorrow" ? "Amanhã" : "Hoje"}</h1>
        </div>

        <div className={styles.heroRight}>
          {totalCount > 0 && (
            <div className={styles.progressBlock} ref={ringRef}>
              <Ring pct={progressPercent} color={progressPercent === 100 ? "#34d399" : "#a78bfa"} size={68} stroke={7}>
                <span className={styles.ringPct}>{progressPercent}%</span>
              </Ring>
              <div className={styles.progressNums}>
                <span className={styles.bigNum}>{completedCount}<span className={styles.bigOf}>/{totalCount}</span></span>
                <span className={styles.bigLbl}>feitas</span>
              </div>
            </div>
          )}
          <button onClick={() => setIsModalOpen(true)} className={styles.btnNova}>
            <span className={styles.btnPlus}>+</span> Nova tarefa
          </button>
        </div>
      </div>

      {/* ── Abas Hoje/Amanhã + filtros + busca/sincronizar ── */}
      <div className={styles.filterRow}>
        <div className={styles.leftGroup}>
          <div className={styles.segment}>
            <Link href="/daily"    className={`${styles.segBtn} ${mode === "today"    ? styles.segActive : ""}`}>Hoje</Link>
            <Link href="/tomorrow" className={`${styles.segBtn} ${mode === "tomorrow" ? styles.segActive : ""}`}>Amanhã</Link>
          </div>
        </div>

        <div className={styles.tools}>
          {searchOpen ? (
            <div className={styles.searchBox}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>
              </svg>
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar tarefa..."
                autoFocus
                className={styles.searchInput}
              />
              <button onClick={() => { setSearchOpen(false); setSearch(""); }} className={styles.searchClose} title="Fechar busca">✕</button>
            </div>
          ) : (
            <button onClick={() => setSearchOpen(true)} className={styles.iconBtn} title="Buscar">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>
              </svg>
            </button>
          )}
          <button onClick={() => onRefresh()} disabled={syncing} className={styles.iconBtn} title="Sincronizar">
            <svg
              width="15" height="15" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
              className={syncing ? styles.spinning : ""}
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>
            </svg>
          </button>
        </div>
      </div>

      {celebrando && (
        <div className={styles.diaFechado} role="status" aria-live="polite" onAnimationEnd={() => setCelebrando(false)}>
          <span className={styles.diaFechadoIcone}>✓</span>
          <span>
            <strong>Dia fechado</strong>
            <small>{totalCount} de {totalCount} tarefas feitas</small>
          </span>
        </div>
      )}

      {isModalOpen && (
        <QuickAddModal
          onClose={() => setIsModalOpen(false)}
          onSuccess={(msg) => { setIsModalOpen(false); onRefresh(msg); }}
          initialProjectId={activeProject}
          clients={clients}
        />
      )}
    </div>
  );
}
