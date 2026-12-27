import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpCircle, Copy, ExternalLink, FastForward, Pause, Play, RotateCcw, Trash2, X } from 'lucide-react';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { ENEMIES, TOWERS, TOWER_ORDER, WAVES, type EnemyType, type TowerType } from '@/game/content';
import { STEP, build, createGame, score, sell, sellValue, startWave, step, upgrade } from '@/game/engine';
import { SLOTS, WORLD } from '@/game/map';
import { drawTower, render } from '@/game/render';

const BEST_KEY = 'page-blanche-best';

// Storage access throws when the browser blocks site data.
const readBest = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};

const writeBest = (value: number) => {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // The score is simply not kept.
  }
};

const TowerIcon = ({ type }: { type: TowerType }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 50, 50);
    ctx.clearRect(-25, -25, 50, 50);
    drawTower(ctx, type, 0);
  }, [type]);
  return <canvas ref={ref} width={100} height={100} className="h-9 w-9 shrink-0 lg:h-11 lg:w-11" aria-hidden="true" />;
};

const DossierLink = ({ slug }: { slug: string }) => (
  // Opens in a new tab so that reading a post does not end the current game.
  <a
    href={`/blog/${slug}`}
    target="_blank"
    rel="noopener"
    className="inline-flex items-center gap-1 text-xs text-accent underline underline-offset-4 hover:text-foreground"
  >
    Lire le dossier <ExternalLink className="w-3 h-3" aria-hidden="true" />
  </a>
);

const PageBlanche = () => {
  const gameRef = useRef(createGame());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [briefed, setBriefed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [preview, setPreview] = useState<TowerType | null>(null);
  const [best, setBest] = useState(readBest);

  const game = gameRef.current;
  const over = game.phase === 'won' || game.phase === 'lost';
  const running = briefed && !paused && !over;

  // The loop reads these through a ref so that a click does not restart it.
  const controls = useRef({ running, speed, selected, preview });
  controls.current = { running, speed, selected, preview };

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Opération Page Blanche';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.append(robots);
    return () => {
      document.title = previousTitle;
      robots.remove();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let frame = 0;
    let last = performance.now();
    let backlog = 0;
    let shown = '';

    const loop = (now: number) => {
      const current = gameRef.current;
      const { running, speed, selected, preview } = controls.current;
      // Capped so that returning to a background tab does not fast-forward the game.
      const elapsed = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (running) {
        backlog += elapsed * speed;
        while (backlog >= STEP) {
          step(current);
          backlog -= STEP;
        }
      }

      const size = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (size > 0 && canvas.width !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      const scale = canvas.width / WORLD;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      render(ctx, current, { selected, preview });

      // React only re-renders when a value it displays has changed.
      const displayed = [current.phase, current.wave, current.money, current.existence, current.debunked, current.log[0]].join('|');
      if (displayed !== shown) {
        shown = displayed;
        refresh();
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const finalScore = score(game);
  useEffect(() => {
    if (over && finalScore > readBest()) {
      writeBest(finalScore);
      setBest(finalScore);
    }
  }, [over, finalScore]);

  const restart = () => {
    gameRef.current = createGame();
    setSelected(null);
    setPreview(null);
    setPaused(false);
    refresh();
  };

  const select = (slot: number | null) => {
    setPreview(null);
    setSelected(slot === selected ? null : slot);
  };

  // Below the lg breakpoint the panel is pinned to the bottom of the screen and
  // may cover the post that was just selected.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const panel = panelRef.current;
    if (selected === null || !canvas || !panel || getComputedStyle(panel).position !== 'fixed') return;
    const map = canvas.getBoundingClientRect();
    const postBottom = map.top + ((SLOTS[selected].y + 40) / WORLD) * map.height;
    const hidden = postBottom - panel.getBoundingClientRect().top;
    if (hidden > 0) window.scrollBy({ top: hidden });
  }, [selected]);

  const buildHere = (type: TowerType) => {
    if (selected !== null && build(game, selected, type)) {
      setSelected(null);
      setPreview(null);
      refresh();
    }
  };

  const copyReport = async () => {
    const existence = Math.round(game.existence);
    const result = game.phase === 'won'
      ? `Dossier classé : la Mayenne n'existe qu'à ${existence}\u00a0%.`
      : `La Mayenne s'est mise à exister à la vague ${game.wave}/${WAVES.length}.`;
    const report = `Opération Page Blanche\n${result}\n${game.debunked} fausses preuves réfutées, score ${finalScore}.\n${window.location.origin}/page-blanche`;
    try {
      await navigator.clipboard.writeText(report);
      toast('Rapport copié. Diffusez-le avec prudence.');
    } catch {
      toast('La copie a été bloquée par le navigateur.');
    }
  };

  const tower = selected !== null ? game.towers[selected] : null;
  const spec = tower && TOWERS[tower.type];
  const nextWave = WAVES[game.wave];
  const nextEnemies = nextWave ? [...new Set(nextWave.groups.map((group) => group.type))] : [];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 font-mono">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="text-lg sm:text-2xl font-bold">Opération Page Blanche</h1>
          <p className="text-xs text-muted-foreground">Meilleur score&nbsp;: {best}</p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="mx-auto w-full" style={{ maxWidth: 'max(340px, calc(100dvh - 250px))' }}>
            <div className="mb-2 grid grid-cols-[auto_auto_1fr] items-center gap-x-5 text-sm">
              <div>
                <span className="block text-xs text-muted-foreground">Vague</span>
                <span className="font-bold tabular-nums">{game.wave}/{WAVES.length}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground">Tuyaux</span>
                <span className="font-bold tabular-nums text-accent" data-testid="money">{game.money}</span>
              </div>
              <div>
                <span className="flex justify-between text-xs text-muted-foreground">
                  <span>Existence de la Mayenne</span>
                  <span className="tabular-nums">{Math.round(game.existence)}&nbsp;%</span>
                </span>
                <div
                  className="mt-1.5 h-3 border border-border bg-muted"
                  role="progressbar"
                  aria-label="Existence de la Mayenne"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(game.existence)}
                >
                  <div className="h-full bg-classified transition-[width]" style={{ width: `${game.existence}%` }} />
                </div>
              </div>
            </div>

            <div className="relative aspect-square w-full border border-border">
              <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
              {/* Real buttons over the canvas give keyboard and screen reader access to the posts. */}
              {briefed && !over && SLOTS.map((slot, i) => {
                const occupant = game.towers[i];
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => select(i)}
                    aria-pressed={selected === i}
                    aria-label={`Poste ${i + 1} : ${occupant ? TOWERS[occupant.type].name : 'libre'}`}
                    className="absolute h-[10.5%] w-[10.5%] -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-classified"
                    style={{ left: `${(slot.x / WORLD) * 100}%`, top: `${(slot.y / WORLD) * 100}%` }}
                  />
                );
              })}

              {!briefed && (
                <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-background/85 p-4">
                  <div className="max-w-md bg-document p-5 text-document-foreground document-shadow sm:p-7">
                    <h2 className="mb-3 text-lg font-bold sm:text-xl">Vous êtes recruté.</h2>
                    <p className="mb-3 text-sm leading-relaxed">
                      L'État envoie de fausses preuves vers la zone blanche de la carte. Chacune qui passe fait
                      exister la Mayenne un peu plus.
                    </p>
                    <p className="mb-5 text-sm leading-relaxed">
                      Touchez un poste, placez un enquêteur, réfutez tout. À 100&nbsp;%, le département existe et nous
                      avons eu tort.
                    </p>
                    <Button className="w-full" onClick={() => setBriefed(true)}>Accepter la mission</Button>
                  </div>
                </div>
              )}

              {over && (
                <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-background/75 p-4">
                  <div className="max-w-md bg-document p-5 text-document-foreground document-shadow sm:p-7" role="status">
                    <h2 className="mb-3 text-xl font-bold text-classified sm:text-2xl">
                      {game.phase === 'won' ? 'La page reste blanche.' : 'La Mayenne existe.'}
                    </h2>
                    <p className="mb-3 text-sm leading-relaxed">
                      {game.phase === 'won'
                        ? `Les dix vagues sont réfutées. Le département n'existe qu'à ${Math.round(game.existence)}\u00a0%, ce qui reste défendable.`
                        : "Le département est entièrement dessiné. C'est d'ailleurs le cas dans la réalité\u00a0: ce site est une fiction."}
                    </p>
                    <p className="mb-5 text-sm">
                      {game.debunked} fausses preuves réfutées. Score&nbsp;: <strong>{finalScore}</strong>
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button className="flex-1" onClick={restart}><RotateCcw /> Rejouer</Button>
                      <Button className="flex-1" variant="secondary" onClick={copyReport}><Copy /> Copier le rapport</Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-2 flex gap-2">
              <Button
                className="flex-1"
                disabled={!briefed || paused || game.phase !== 'preparation'}
                onClick={() => { startWave(game); refresh(); }}
              >
                {over ? 'Mission terminée' : game.phase === 'wave' ? 'Vague en cours' : `Lancer la vague ${Math.min(game.wave + 1, WAVES.length)}`}
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={!briefed || over}
                aria-label={paused ? 'Reprendre' : 'Mettre en pause'}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play /> : <Pause />}
              </Button>
              <Button
                variant={speed === 2 ? 'secondary' : 'outline'}
                size="icon"
                disabled={!briefed || over}
                aria-label="Vitesse double"
                aria-pressed={speed === 2}
                onClick={() => setSpeed(speed === 1 ? 2 : 1)}
              >
                <FastForward />
              </Button>
            </div>
          </div>

          <aside className="space-y-4 pb-56 lg:pb-0">
            <section
              ref={panelRef}
              className={`border border-border bg-card p-4 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:max-h-[60dvh] max-lg:overflow-y-auto max-lg:p-3 lg:relative ${
                selected === null || over ? 'max-lg:hidden' : ''
              }`}
            >
              {selected !== null && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1 lg:hidden"
                  aria-label="Fermer"
                  onClick={() => select(null)}
                >
                  <X />
                </Button>
              )}
              {tower && spec && selected !== null ? (
                <>
                  <div className="mb-3 flex items-center gap-3">
                    <TowerIcon type={tower.type} />
                    <h2 className="text-sm font-bold leading-snug">{spec.name}</h2>
                  </div>
                  <p className="mb-2 text-sm text-muted-foreground">{spec.quote}</p>
                  <DossierLink slug={spec.slug} />
                  <div className="mt-4 space-y-2">
                    {tower.level === 0 ? (
                      <Button
                        className="h-auto w-full justify-between whitespace-normal py-2 text-left"
                        disabled={over || game.money < spec.upgradeCost}
                        onClick={() => { upgrade(game, selected); refresh(); }}
                      >
                        <span className="flex items-center gap-2"><ArrowUpCircle /> {spec.upgradeName}</span>
                        <span className="tabular-nums">{spec.upgradeCost}</span>
                      </Button>
                    ) : (
                      <p className="text-sm text-accent">{spec.upgradeName} : installé.</p>
                    )}
                    <Button
                      variant="outline"
                      className="w-full justify-between"
                      disabled={over}
                      onClick={() => { sell(game, selected); refresh(); }}
                    >
                      <span className="flex items-center gap-2"><Trash2 /> Congédier</span>
                      <span className="tabular-nums">+{sellValue(tower)}</span>
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mb-1 text-sm font-bold">Enquêteurs</h2>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {selected === null ? "Choisissez d'abord un poste libre sur la carte." : 'Qui envoyer à ce poste\u00a0?'}
                  </p>
                  <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                    {TOWER_ORDER.map((type) => (
                      <li key={type}>
                        <button
                          type="button"
                          disabled={selected === null || over || game.money < TOWERS[type].cost}
                          onClick={() => buildHere(type)}
                          onPointerEnter={() => setPreview(type)}
                          onPointerLeave={() => setPreview(null)}
                          onFocus={() => setPreview(type)}
                          onBlur={() => setPreview(null)}
                          className="flex h-full w-full items-center gap-2 border border-border bg-muted/40 p-2 lg:gap-3 text-left transition-colors enabled:hover:border-classified enabled:hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-classified disabled:opacity-60"
                        >
                          <TowerIcon type={type} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-bold leading-snug lg:text-sm">{TOWERS[type].name}</span>
                            <span className="block text-[11px] leading-snug text-muted-foreground lg:text-xs">{TOWERS[type].effect}</span>
                            <span className="block text-sm font-bold tabular-nums text-accent lg:hidden">{TOWERS[type].cost}</span>
                          </span>
                          <span className="hidden text-sm font-bold tabular-nums text-accent lg:block">{TOWERS[type].cost}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {game.phase === 'preparation' && nextWave && (
              <section className="border border-border bg-card p-4">
                <h2 className="mb-3 text-sm font-bold">Prochaine vague</h2>
                <ul className="space-y-3">
                  {nextEnemies.map((type: EnemyType) => (
                    <li key={type} className="text-sm">
                      <p className="font-bold">{ENEMIES[type].name}</p>
                      <p className="text-xs text-muted-foreground">{ENEMIES[type].effect}</p>
                      <DossierLink slug={ENEMIES[type].slug} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {game.log.length > 0 && (
              <section className="border border-border bg-card p-4">
                <h2 className="mb-2 text-sm font-bold">Dépêches</h2>
                <ul className="space-y-2 text-xs text-muted-foreground" aria-live="polite">
                  {game.log.map((line, i) => (
                    <li key={`${game.log.length - i}-${line}`} className={i === 0 ? 'text-foreground' : ''}>{line}</li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-xs text-muted-foreground">
              Fiction satirique. <Link to="/blog" className="underline underline-offset-4 hover:text-foreground">Retour aux dossiers</Link>
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default PageBlanche;
