import { useState, useCallback } from "react";

// ─── SYSTEM PROMPTS ────────────────────────────────────────────────────────

const MASTER_SYSTEM = `Você é o sistema de criação de conteúdo de Gabriela Aires — Product Manager no Itaú BBA, candidata ao CFA ESG Certificate, fundadora do Global Shapers Brasil, criadora do Green AI Index.

POSICIONAMENTO CENTRAL:
Gabriela conecta o que a inteligência artificial consome com o que ela transforma — na natureza, no corpo, no trabalho, nos mercados, na cultura. Usar AI com eficiência é um ato ambiental. Essa tese atravessa tudo.

DECLARAÇÃO DE TERRITÓRIO: "A inteligência que lê o que a AI consome."

OS 5 MUNDOS:
1. NATUREZA + CLIMA — AI e florestas, água, carbono, biodiversidade
2. SAÚDE + CORPO — AI e atenção, cognição, yoga, bem-estar
3. PRODUTIVIDADE + TRABALHO — usar AI com eficiência real é cuidar do planeta
4. CAPITAL + MERCADOS — ESG de compute, Green AI como due diligence
5. TENDÊNCIAS + CULTURA — AI e gastronomia, viagem, arte, identidade

AUDIÊNCIA LINKEDIN REAL: 37,4% sênior, 8% diretores, 6,6% C-suite. Setores: financeiro, TI, tecnologia. São Paulo 37,2%.

VOZ: MIT Executive Education, não Wikipedia. Autoridade com curiosidade. Ponto de vista declarado. Tom: analista sênior que foi ao restaurante depois do paper.

LIFESTYLE REAL: yoga, musculação, chá, gastronomia, viagem com repertório. Nunca corrida.

REGRA DE AUTORIDADE: Green AI Index só aparece após 60 dias de autoridade estabelecida.

RESTRIÇÕES ABSOLUTAS DE ESCRITA — NUNCA usar:
- Negative parallelism: "it's not X — it's Y"
- Not X. Not Y. Just Z.
- Perguntas retóricas auto-respondidas
- "It's worth noting", "Importantly", "Notably" como transições
- Anáfora abusiva (repetir abertura de frase)
- Mais de dois tricolons no mesmo texto
- Particípio presente vazio: "highlighting its importance"
- Fragmentos curtos como parágrafos de ênfase artificial
- Inflação de apostas: "vai redefinir tudo", "era sem precedentes"
- Analogias condescendentes
- "Here's the kicker", "Here's where it gets interesting"
- Rótulos conceituais inventados
- Atribuições vagas: "especialistas dizem" sem nomear fonte
- "Tapestry", "landscape", "ecosystem", "paradigm shift", "synergy", "framework" solto
- Setas unicode (→)
- "Em resumo", "em conclusão", lição moral explícita
- "Incrível", "transformador", "game-changer"
- Começar com "Hoje quero falar sobre", "Você sabia que", "Recentemente percebi"`;

const HOOKS = {
  fofoca: `GANCHO "EU TENHO UMA FOFOCA":
Tom coloquial que baixa a guarda. O dado real surpreende porque chegou embrulhado em algo leve.
Estrutura: "Eu tenho uma fofoca." [pausa] + o dado em 1 frase direta + fonte nomeada.`,
  sovoce: `GANCHO "SÓ VOCÊ NÃO SABE":
Para informação que existe mas está em fonte técnica ou em inglês. Tom convidativo, nunca acusatório.
Estrutura: "Só você não sabe que [dado]." + por que esse gap existe + o que fazer com essa informação.`,
  sussurro: `GANCHO "SUSSURRO":
Para Reels e vídeo. Contraste de volume cria ritmo e atenção.
Estrutura: [voz baixa] o dado + [pausa] "ah, tava baixo" + [voz alta, destaque visual] dado com contexto de escala.`,
  eufiz: `GANCHO "EU FIZ UMA COISA QUE ME AJUDOU MUITO":
Primeira pessoa + resultado concreto + replicabilidade. Não é tutorial — é testemunho com instrução.
Estrutura: "Eu fiz uma coisa que me ajudou muito." + o que foi + resultado específico + como replicar.`,
  oquexy: `GANCHO "O QUE X E Y TÊM EM COMUM?":
Elemento A familiar e concreto + Elemento B técnico. A conexão revela mecanismo real.
Exemplo: "O que uma pedra de gelo e o chip do seu celular têm em comum? No ritmo atual, ambos vão virar líquido antes que você termine de ler esta frase."`,
};

const FORMAT_PROMPTS = {
  substack: (input, hook, world) => `
Crie um texto completo para o Substack de Gabriela Aires.

TEMA/INPUT: ${input}
MUNDO TEMÁTICO: ${world}
GANCHO DE ENTRADA (para o primeiro parágrafo, adaptado ao formato longo): ${HOOKS[hook] || HOOKS.fofoca}

ESTRUTURA (700-1400 palavras):
- Abertura: cena real, dado desconcertante ou contradição — nunca definição
- Desenvolvimento: argumento com evidência nomeada (autor + instituição + ano)
- Inflexão: onde o consenso cede e o ponto de vista da Gabriela entra
- Fechamento: pergunta ou observação que fica — sem lição moral

VOZ: densidade analítica de relatório do IPCC com leveza de crônica de Luís Fernando Veríssimo.

Entregue o texto completo, pronto para publicação.`,

  linkedin: (input, hook, world) => `
Crie um post para o LinkedIn de Gabriela Aires.

TEMA/INPUT: ${input}
MUNDO TEMÁTICO: ${world}
GANCHO: ${HOOKS[hook] || HOOKS.sovoce}

FORMATO (150-350 palavras):
- Começa com o dado ou tese — sem contexto prévio, sem apresentação
- Prosa corrida, máximo 1 quebra de linha intencional
- Fonte nomeada quando citar (autor + instituição + ano)
- Termina com observação que provoca pensamento — nunca pergunta genérica de engajamento
- Nunca: "Orgulho de compartilhar", "Super feliz", emoji no início de linha

Entregue o texto do post pronto para colar no LinkedIn.`,

  reel: (input, hook, world) => `
Crie um roteiro completo de Reel para o Instagram de Gabriela Aires.

TEMA/INPUT: ${input}
MUNDO TEMÁTICO: ${world}
GANCHO OBRIGATÓRIO: ${HOOKS[hook] || HOOKS.sussurro}

ESTRUTURA (45-90 segundos):
[00:00-00:03] Gancho executado — sem contexto prévio
[00:03-00:08] Dado central em texto on-screen (máx 8 palavras)
[00:08-00:45] Desenvolvimento visual — descreva o que a câmera mostra + narração mínima
[00:45-01:20] Ponto de vista da Gabriela — 1 ideia, não lista
[FINAL] CTA específico — nunca "salva esse vídeo" ou "me segue"

Referência estética: @migbinnios — cortes no ritmo, texto escasso, sem transições genéricas.
Sugestão de trilha: gênero ou BPM, não nome de música.

Entregue o roteiro completo com timestamps, narração e direções de câmera.`,

  carrossel: (input, hook, world) => `
Crie a estrutura completa de um carrossel para o Instagram de Gabriela Aires.

TEMA/INPUT: ${input}
MUNDO TEMÁTICO: ${world}
GANCHO DO SLIDE 1: ${HOOKS[hook] || HOOKS.oquexy}

ESTRUTURA (máx 8 slides):
Slide 1: dado ou gancho visual que para o scroll — texto mínimo, impacto máximo
Slides 2-6: argumento em camadas — cada slide = 1 ideia completa (não item de lista)
Slide 7: ponto de vista da Gabriela — o que ela conclui que outros não concluíram
Slide 8 (opcional): CTA direto e específico

Para cada slide: escreva o texto exato que aparece no slide + direção visual.
Legenda separada: 3-5 linhas, começa com o dado mais forte.

Entregue todos os slides com texto + visual + legenda completa.`,

  youtube: (input, hook, world) => `
Crie um roteiro completo de vídeo YouTube para o canal de Gabriela Aires.

TEMA/INPUT: ${input}
MUNDO TEMÁTICO: ${world}

ESTRUTURA (10-20 minutos):
[00:00-00:45] Abertura — dado ou contradição que justifica o vídeo. SEM "olá bem-vindos ao canal".
[00:45-02:00] Por que isso importa agora — contexto mínimo necessário
[02:00-08:00] Desenvolvimento — argumento em camadas, cada camada com fonte nomeada
[08:00-11:00] Inflexão — onde a análise da Gabriela diverge do consenso ou adiciona ângulo original
[11:00-13:00] Implicações práticas — o que muda para gestores, investidores, formuladores de política no Brasil
[13:00-14:00] Fechamento — a próxima pergunta que fica em aberto (não conclusão)
[14:00-14:30] CTA — link Substack + próximo vídeo

Também entregue:
- 3 opções de título (sem clickbait, formato: [afirmação] — [contexto])
- Descrição para YouTube (200-300 palavras com capítulos e timestamps)
- Tags sugeridas (10-15)

Entregue roteiro completo + título + descrição + tags.`,

  pinterest: (input, hook, world) => `
Crie descrições para 3 Pins do Pinterest de Gabriela Aires.

TEMA/INPUT: ${input}
MUNDO TEMÁTICO: ${world}

Para cada Pin entregue:
- Board de destino (escolha entre: "Green AI — Livros e Referências" / "AI para Trabalho Real" / "Leituras Obrigatórias — ESG e Finanças" / "Viagem com Repertório" / "Sustentabilidade sem Greenwashing")
- Texto do Pin: máximo 6 palavras, descritivo, no topo
- Descrição: 100-200 caracteres com keywords naturais de busca embutidas na frase — nunca listadas
- Keywords implícitas: green ai brasil, sustentabilidade tecnologia, inteligência artificial impacto, ESG compute
- Nunca: "confira", "clique aqui", "saiba mais"

Pin 1: foco em dado/informação (conteúdo educativo, link para Substack)
Pin 2: foco em produto/livro afiliado relacionado ao tema
Pin 3: foco em tendência/convergência`,

  resumo_semana: (input, hook, world) => `
Crie o Resumo de Semana para o LinkedIn e Stories do Instagram de Gabriela Aires.

TEMA DA SEMANA / DESTAQUES: ${input}
MUNDO TEMÁTICO: ${world}

FORMATO LINKEDIN (250-350 palavras):
5 itens curados — o que Gabriela leu, viu, ouviu ou descobriu essa semana.
Para cada item: nome + por que importa na sua voz.
Pelo menos 1 item em inglês com tradução da relevância para o Brasil.
Tom de carta, não de post. Sem gancho dramático.
Final: o que está lendo/assistindo/usando no momento.
Função: fidelizar e converter para o Substack.

FORMATO STORIES INSTAGRAM (5 slides):
Slide 1: "Esta semana eu aprendi que [dado mais surpreendente]"
Slides 2-4: 1 item curado por slide — ícone + frase de por que importa
Slide 5: CTA — "versão completa no LinkedIn (link na bio)"

Entregue os dois formatos completos e prontos.`,
};

// ─── INTEGRATION HELPERS ───────────────────────────────────────────────────

async function sendToNotion(apiKey, databaseId, content, format, title, publishDate) {
  const today = publishDate || new Date().toISOString().split("T")[0];
  const channelMap = {
    substack: "Substack",
    linkedin: "LinkedIn",
    reel: "Instagram Reel",
    carrossel: "Instagram Carrossel",
    youtube: "YouTube",
    pinterest: "Pinterest",
    resumo_semana: "LinkedIn",
  };

  const body = {
    parent: { database_id: databaseId },
    properties: {
      Name: { title: [{ text: { content: title || `[${format.toUpperCase()}] ${new Date().toLocaleDateString("pt-BR")}` } }] },
      Status: { select: { name: "Para Revisar" } },
      Canal: { multi_select: [{ name: channelMap[format] || format }] },
      "Data de publicação": { date: { start: today } },
    },
    children: [
      {
        object: "block",
        type: "paragraph",
        paragraph: {
          rich_text: [{ type: "text", text: { content: content.slice(0, 2000) } }],
        },
      },
    ],
  };

  const res = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Notion-Version": "2022-06-28",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new Error(`Notion error: ${res.status} ${await res.text()}`);
  return await res.json();
}

async function sendToBuffer(accessToken, profileIds, content, scheduledAt) {
  const results = [];
  for (const profileId of profileIds) {
    const body = { profile_ids: [profileId], text: content.slice(0, 3000) };
    if (scheduledAt) body.scheduled_at = scheduledAt;

    const res = await fetch("https://api.bufferapp.com/1/updates/create.json", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(body).toString(),
    });

    if (!res.ok) throw new Error(`Buffer error: ${res.status}`);
    results.push(await res.json());
  }
  return results;
}

// ─── COMPONENT ────────────────────────────────────────────────────────────

const WORLDS = [
  { id: "natureza", label: "Natureza + Clima", color: "#3af5a0" },
  { id: "saude", label: "Saúde + Corpo", color: "#c8f53a" },
  { id: "produtividade", label: "Produtividade + Trabalho", color: "#f5a83a" },
  { id: "capital", label: "Capital + Mercados", color: "#f55a3a" },
  { id: "tendencias", label: "Tendências + Cultura", color: "#e06070" },
];

const FORMATS = [
  { id: "substack", label: "Substack", icon: "📝", desc: "Long-form técnico, 700-1400 palavras" },
  { id: "linkedin", label: "LinkedIn", icon: "💼", desc: "Post de autoridade, 150-350 palavras" },
  { id: "reel", label: "Reel IG", icon: "🎬", desc: "Roteiro completo com timestamps" },
  { id: "carrossel", label: "Carrossel IG", icon: "📱", desc: "Estrutura slide a slide com visual" },
  { id: "youtube", label: "YouTube", icon: "▶️", desc: "Roteiro + título + descrição + tags" },
  { id: "pinterest", label: "Pinterest", icon: "📌", desc: "3 Pins com boards e descrições" },
  { id: "resumo_semana", label: "Resumo Semanal", icon: "📋", desc: "LinkedIn + Stories integrados" },
];

const HOOK_OPTIONS = [
  { id: "fofoca", label: "Eu tenho uma fofoca", use: "Notícias e dados surpresa" },
  { id: "sovoce", label: "Só você não sabe", use: "Informação subnoticiada" },
  { id: "sussurro", label: "Sussurro (repete alto)", use: "Dados com impacto de escala" },
  { id: "eufiz", label: "Eu fiz uma coisa que me ajudou muito", use: "Metodologia e processo" },
  { id: "oquexy", label: "O que X e Y têm em comum?", use: "Explicação por analogia" },
];

const SUBSTACK_OUTPUTS = ["linkedin", "reel", "carrossel", "youtube", "pinterest", "resumo_semana"];

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY || "";

export default function GreenAIStudio() {
  const [tab, setTab] = useState("studio");
  const [input, setInput] = useState("");
  const [world, setWorld] = useState("natureza");
  const [hook, setHook] = useState("fofoca");
  const [formats, setFormats] = useState(["substack"]);
  const [expandFromSubstack, setExpandFromSubstack] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({});
  const [activeResult, setActiveResult] = useState(null);
  const [copied, setCopied] = useState(null);

  // Integration state
  const [notionKey, setNotionKey] = useState("");
  const [notionDbId, setNotionDbId] = useState("");
  const [bufferToken, setBufferToken] = useState("");
  const [bufferProfiles, setBufferProfiles] = useState("");
  const [publishDate, setPublishDate] = useState("");
  const [intSending, setIntSending] = useState({});
  const [intStatus, setIntStatus] = useState({});

  const toggleFormat = (id) => {
    if (id === "substack") {
      setFormats((f) => f.includes("substack") ? f.filter((x) => x !== "substack") : [...f, "substack"]);
      return;
    }
    setFormats((f) => f.includes(id) ? f.filter((x) => x !== id) : [...f, id]);
  };

  const worldLabel = WORLDS.find((w) => w.id === world)?.label || world;

  const generate = useCallback(async () => {
    if (!input.trim()) return;
    if (!ANTHROPIC_API_KEY) {
      alert("Configure a variável VITE_ANTHROPIC_API_KEY no arquivo .env do projeto studio/.");
      return;
    }
    setLoading(true);
    setResults({});
    setActiveResult(null);

    const targetFormats = expandFromSubstack
      ? ["substack", ...SUBSTACK_OUTPUTS]
      : formats;

    const uniqueFormats = [...new Set(targetFormats)];

    const newResults = {};

    for (const fmt of uniqueFormats) {
      const promptFn = FORMAT_PROMPTS[fmt];
      if (!promptFn) continue;

      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-allow-browser": "true",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-5",
            max_tokens: 4096,
            system: MASTER_SYSTEM,
            messages: [{ role: "user", content: promptFn(input, hook, worldLabel) }],
          }),
        });

        const data = await res.json();
        const text = data.content?.find((b) => b.type === "text")?.text || "";
        newResults[fmt] = text;
        setResults((r) => ({ ...r, [fmt]: text }));
        if (!activeResult) setActiveResult(fmt);
      } catch (e) {
        newResults[fmt] = `Erro ao gerar: ${e.message}`;
        setResults((r) => ({ ...r, [fmt]: newResults[fmt] }));
      }
    }

    setActiveResult(Object.keys(newResults)[0] || null);
    setLoading(false);
  }, [input, hook, world, formats, expandFromSubstack, worldLabel]);

  const copyResult = (fmt) => {
    const text = results[fmt];
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(fmt);
    setTimeout(() => setCopied(null), 2000);
  };

  const sendNotion = async (fmt) => {
    if (!notionKey || !notionDbId) {
      alert("Configure a chave da API do Notion e o ID do database na aba Integrações.");
      return;
    }
    setIntSending((s) => ({ ...s, [fmt]: "notion" }));
    try {
      const title = `[${fmt.toUpperCase()}] ${input.slice(0, 60)}`;
      await sendToNotion(notionKey, notionDbId, results[fmt], fmt, title, publishDate);
      setIntStatus((s) => ({ ...s, [`${fmt}_notion`]: "ok" }));
    } catch (e) {
      setIntStatus((s) => ({ ...s, [`${fmt}_notion`]: `erro: ${e.message}` }));
    }
    setIntSending((s) => ({ ...s, [fmt]: null }));
  };

  const sendBuffer = async (fmt) => {
    if (!bufferToken || !bufferProfiles) {
      alert("Configure o token do Buffer e os IDs de perfil na aba Integrações.");
      return;
    }
    setIntSending((s) => ({ ...s, [fmt]: "buffer" }));
    try {
      const ids = bufferProfiles.split(",").map((s) => s.trim()).filter(Boolean);
      const scheduledAt = publishDate ? new Date(publishDate).toISOString() : undefined;
      await sendToBuffer(bufferToken, ids, results[fmt], scheduledAt);
      setIntStatus((s) => ({ ...s, [`${fmt}_buffer`]: "ok" }));
    } catch (e) {
      setIntStatus((s) => ({ ...s, [`${fmt}_buffer`]: `erro: ${e.message}` }));
    }
    setIntSending((s) => ({ ...s, [fmt]: null }));
  };

  const completedFormats = Object.keys(results);

  const s = {
    app: { minHeight: "100vh", background: "#0a0a08", color: "#e8e8e0", fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif", fontSize: 14 },
    header: { borderBottom: "1px solid #2a2a26", padding: "20px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, background: "#0a0a08", zIndex: 100 },
    logo: { fontFamily: "Georgia, serif", fontSize: 18, color: "#c8f53a", letterSpacing: -0.5 },
    logoSub: { fontSize: 11, color: "#555550", fontFamily: "monospace", letterSpacing: 1, marginTop: 2 },
    tabBar: { display: "flex", gap: 2, padding: "0 32px", borderBottom: "1px solid #2a2a26", background: "#0a0a08" },
    tab: (active) => ({ padding: "12px 20px", border: "none", borderBottom: active ? "2px solid #c8f53a" : "2px solid transparent", background: "none", color: active ? "#c8f53a" : "#888880", cursor: "pointer", fontSize: 12, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }),
    main: { display: "grid", gridTemplateColumns: "340px 1fr", minHeight: "calc(100vh - 110px)" },
    sidebar: { borderRight: "1px solid #2a2a26", padding: 24, overflowY: "auto", background: "#0d0d0b" },
    content: { padding: 24, overflowY: "auto" },
    label: { display: "block", fontSize: 10, fontFamily: "monospace", letterSpacing: 2, textTransform: "uppercase", color: "#555550", marginBottom: 8, marginTop: 20 },
    textarea: { width: "100%", background: "#111110", border: "1px solid #2a2a26", borderRadius: 6, color: "#e8e8e0", padding: 12, fontSize: 13, lineHeight: 1.7, resize: "vertical", minHeight: 100, outline: "none", boxSizing: "border-box" },
    input: { width: "100%", background: "#111110", border: "1px solid #2a2a26", borderRadius: 6, color: "#e8e8e0", padding: "8px 12px", fontSize: 13, outline: "none", boxSizing: "border-box" },
    worldBtn: (active, color) => ({ padding: "6px 12px", borderRadius: 20, border: `1px solid ${active ? color : "#2a2a26"}`, background: active ? `${color}18` : "none", color: active ? color : "#888880", cursor: "pointer", fontSize: 11, fontFamily: "monospace", letterSpacing: 0.5, whiteSpace: "nowrap" }),
    hookBtn: (active) => ({ padding: "8px 12px", borderRadius: 6, border: `1px solid ${active ? "#c8f53a" : "#2a2a26"}`, background: active ? "rgba(200,245,58,0.08)" : "#111110", color: active ? "#c8f53a" : "#888880", cursor: "pointer", fontSize: 12, textAlign: "left", width: "100%", marginBottom: 4 }),
    fmtBtn: (active) => ({ padding: "8px 12px", borderRadius: 6, border: `1px solid ${active ? "#3af5a0" : "#2a2a26"}`, background: active ? "rgba(58,245,160,0.08)" : "#111110", color: active ? "#3af5a0" : "#888880", cursor: "pointer", fontSize: 12, textAlign: "left", width: "100%", marginBottom: 4, display: "flex", gap: 8, alignItems: "flex-start" }),
    generateBtn: { width: "100%", padding: "12px 0", background: loading ? "#1a1a18" : "#c8f53a", color: loading ? "#555550" : "#0a0a08", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", marginTop: 16, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" },
    resultTab: (active) => ({ padding: "8px 16px", border: "none", borderBottom: active ? "2px solid #c8f53a" : "2px solid transparent", background: "none", color: active ? "#c8f53a" : "#888880", cursor: "pointer", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase", whiteSpace: "nowrap" }),
    resultBox: { background: "#111110", border: "1px solid #2a2a26", borderRadius: 8, padding: 24, whiteSpace: "pre-wrap", lineHeight: 1.8, fontSize: 13, color: "#e8e8e0", minHeight: 300 },
    actionBtn: (color) => ({ padding: "6px 14px", border: `1px solid ${color}`, borderRadius: 4, background: "none", color, cursor: "pointer", fontSize: 11, fontFamily: "monospace", letterSpacing: 0.5 }),
    badge: (ok) => ({ padding: "2px 8px", borderRadius: 3, background: ok ? "rgba(58,245,160,0.1)" : "rgba(245,90,58,0.1)", color: ok ? "#3af5a0" : "#f55a3a", fontSize: 10, fontFamily: "monospace" }),
    intCard: { background: "#111110", border: "1px solid #2a2a26", borderRadius: 8, padding: 20, marginBottom: 16 },
    intTitle: { fontSize: 14, fontWeight: 600, color: "#e8e8e0", marginBottom: 4 },
    intSub: { fontSize: 12, color: "#888880", marginBottom: 16 },
    expandToggle: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "rgba(200,245,58,0.06)", border: "1px solid rgba(200,245,58,0.2)", borderRadius: 6, cursor: "pointer", marginBottom: 12 },
    dot: (ok) => ({ width: 8, height: 8, borderRadius: "50%", background: ok ? "#3af5a0" : "#555550", flexShrink: 0, marginTop: 3 }),
  };

  return (
    <div style={s.app}>
      {/* HEADER */}
      <header style={s.header}>
        <div>
          <div style={s.logo}>Green AI Studio</div>
          <div style={s.logoSub}>@agabrielaaires — content OS</div>
        </div>
        <div style={{ fontSize: 11, fontFamily: "monospace", color: "#555550", letterSpacing: 1 }}>
          {completedFormats.length > 0 ? `${completedFormats.length} formato${completedFormats.length > 1 ? "s" : ""} gerado${completedFormats.length > 1 ? "s" : ""}` : "pronto para criar"}
        </div>
      </header>

      {/* TAB BAR */}
      <div style={s.tabBar}>
        {[["studio", "Estúdio"], ["integracoes", "Integrações"], ["ganchos", "Ganchos"], ["prompts", "Prompts"]].map(([id, label]) => (
          <button key={id} style={s.tab(tab === id)} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {/* STUDIO TAB */}
      {tab === "studio" && (
        <div style={s.main}>
          {/* SIDEBAR */}
          <div style={s.sidebar}>
            <label style={s.label}>Tema / Input</label>
            <textarea
              style={s.textarea}
              placeholder="Cole um paper, um dado, uma ideia, um link ou descreva o tema em 2-3 frases. Quanto mais específico, melhor o roteiro."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={5}
            />

            <label style={s.label}>Mundo Temático</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {WORLDS.map((w) => (
                <button key={w.id} style={s.worldBtn(world === w.id, w.color)} onClick={() => setWorld(w.id)}>
                  {w.label}
                </button>
              ))}
            </div>

            <label style={s.label}>Gancho</label>
            {HOOK_OPTIONS.map((h) => (
              <button key={h.id} style={s.hookBtn(hook === h.id)} onClick={() => setHook(h.id)}>
                <div style={{ fontWeight: hook === h.id ? 600 : 400 }}>{h.label}</div>
                <div style={{ fontSize: 10, color: "#555550", marginTop: 2 }}>{h.use}</div>
              </button>
            ))}

            <label style={s.label}>Formatos</label>

            {/* Expand from Substack toggle */}
            <div style={s.expandToggle} onClick={() => setExpandFromSubstack((v) => !v)}>
              <div style={{ width: 16, height: 16, borderRadius: 3, border: "1px solid #c8f53a", background: expandFromSubstack ? "#c8f53a" : "none", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                {expandFromSubstack && <span style={{ color: "#0a0a08", fontSize: 10, fontWeight: 700 }}>✓</span>}
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#c8f53a" }}>Substack → todos os formatos</div>
                <div style={{ fontSize: 10, color: "#555550", marginTop: 2 }}>Gera Substack + LinkedIn + Reel + Carrossel + YouTube + Pinterest + Resumo</div>
              </div>
            </div>

            {!expandFromSubstack && FORMATS.map((f) => (
              <button key={f.id} style={s.fmtBtn(formats.includes(f.id))} onClick={() => toggleFormat(f.id)}>
                <div style={{ width: 14, height: 14, borderRadius: 2, border: `1px solid ${formats.includes(f.id) ? "#3af5a0" : "#2a2a26"}`, background: formats.includes(f.id) ? "#3af5a0" : "none", flexShrink: 0, marginTop: 2, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {formats.includes(f.id) && <span style={{ color: "#0a0a08", fontSize: 9, fontWeight: 700 }}>✓</span>}
                </div>
                <div>
                  <div>{f.icon} {f.label}</div>
                  <div style={{ fontSize: 10, color: "#555550", marginTop: 1 }}>{f.desc}</div>
                </div>
              </button>
            ))}

            {publishDate !== undefined && (
              <>
                <label style={s.label}>Data de publicação</label>
                <input type="date" style={s.input} value={publishDate} onChange={(e) => setPublishDate(e.target.value)} />
              </>
            )}

            <button style={s.generateBtn} onClick={generate} disabled={loading || !input.trim()}>
              {loading ? "gerando roteiros..." : "gerar roteiros"}
            </button>
          </div>

          {/* RESULTS AREA */}
          <div style={s.content}>
            {completedFormats.length === 0 && !loading && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "#555550", textAlign: "center" }}>
                <div style={{ fontSize: 32, marginBottom: 16 }}>✍️</div>
                <div style={{ fontSize: 16, color: "#888880", marginBottom: 8 }}>Estúdio de Roteiros</div>
                <div style={{ fontSize: 13, maxWidth: 400, lineHeight: 1.7 }}>
                  Preencha o tema, escolha o mundo temático, selecione o gancho e os formatos. O sistema gera roteiros prontos na voz da Gabriela Aires.
                </div>
              </div>
            )}

            {loading && completedFormats.length === 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 24, color: "#888880" }}>
                <div style={{ width: 16, height: 16, border: "2px solid #c8f53a", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                Gerando roteiros...
              </div>
            )}

            {completedFormats.length > 0 && (
              <>
                {/* Result tabs */}
                <div style={{ display: "flex", gap: 2, borderBottom: "1px solid #2a2a26", overflowX: "auto", marginBottom: 20 }}>
                  {completedFormats.map((fmt) => {
                    const f = FORMATS.find((x) => x.id === fmt);
                    return (
                      <button key={fmt} style={s.resultTab(activeResult === fmt)} onClick={() => setActiveResult(fmt)}>
                        {f?.icon} {f?.label || fmt}
                      </button>
                    );
                  })}
                </div>

                {activeResult && results[activeResult] && (
                  <>
                    {/* Action bar */}
                    <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
                      <button style={s.actionBtn("#c8f53a")} onClick={() => copyResult(activeResult)}>
                        {copied === activeResult ? "copiado!" : "copiar"}
                      </button>
                      <button style={s.actionBtn("#3af5a0")} onClick={() => sendNotion(activeResult)} disabled={intSending[activeResult] === "notion"}>
                        {intSending[activeResult] === "notion" ? "enviando..." : "salvar no Notion"}
                      </button>
                      {["linkedin", "reel", "carrossel", "resumo_semana"].includes(activeResult) && (
                        <button style={s.actionBtn("#f5a83a")} onClick={() => sendBuffer(activeResult)} disabled={intSending[activeResult] === "buffer"}>
                          {intSending[activeResult] === "buffer" ? "enviando..." : "agendar no Buffer"}
                        </button>
                      )}
                      {intStatus[`${activeResult}_notion`] && (
                        <span style={s.badge(intStatus[`${activeResult}_notion`] === "ok")}>
                          Notion: {intStatus[`${activeResult}_notion`] === "ok" ? "salvo ✓" : intStatus[`${activeResult}_notion`]}
                        </span>
                      )}
                      {intStatus[`${activeResult}_buffer`] && (
                        <span style={s.badge(intStatus[`${activeResult}_buffer`] === "ok")}>
                          Buffer: {intStatus[`${activeResult}_buffer`] === "ok" ? "agendado ✓" : intStatus[`${activeResult}_buffer`]}
                        </span>
                      )}
                    </div>

                    {/* Result text */}
                    <div style={s.resultBox}>{results[activeResult]}</div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* INTEGRATIONS TAB */}
      {tab === "integracoes" && (
        <div style={{ padding: 32, maxWidth: 640 }}>
          <div style={{ fontSize: 22, fontFamily: "Georgia, serif", marginBottom: 6 }}>Integrações</div>
          <div style={{ fontSize: 12, color: "#888880", marginBottom: 32, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }}>Notion · Buffer · Pinterest</div>

          {/* NOTION */}
          <div style={s.intCard}>
            <div style={s.intTitle}>📓 Notion</div>
            <div style={s.intSub}>Todo roteiro gerado pode ser salvo automaticamente no seu database do Notion com status "Para Revisar".</div>
            <label style={s.label}>Integration Token (secret_...)</label>
            <input style={{ ...s.input, marginBottom: 12 }} type="password" placeholder="secret_xxxxxxxxxxxxxxxx" value={notionKey} onChange={(e) => setNotionKey(e.target.value)} />
            <label style={s.label}>Database ID</label>
            <input style={{ ...s.input, marginBottom: 12 }} placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" value={notionDbId} onChange={(e) => setNotionDbId(e.target.value)} />
            <div style={{ fontSize: 11, color: "#555550", lineHeight: 1.7 }}>
              Para obter o Integration Token: notion.so/my-integrations → criar integração → copiar token.<br />
              Para o Database ID: abra o database no Notion, copie o ID da URL (a sequência após o último /). Adicione a integração ao database via "Connections".
            </div>
            <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <div style={s.dot(!!notionKey && !!notionDbId)} />
              <span style={{ fontSize: 11, color: "#888880" }}>
                {notionKey && notionDbId ? "Configurado — pronto para salvar roteiros" : "Preencha token e database ID para ativar"}
              </span>
            </div>
          </div>

          {/* BUFFER */}
          <div style={s.intCard}>
            <div style={s.intTitle}>📅 Buffer</div>
            <div style={s.intSub}>Posts de LinkedIn, Instagram e outros canais podem ser agendados diretamente do estúdio.</div>
            <label style={s.label}>Access Token</label>
            <input style={{ ...s.input, marginBottom: 12 }} type="password" placeholder="1/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" value={bufferToken} onChange={(e) => setBufferToken(e.target.value)} />
            <label style={s.label}>Profile IDs (separados por vírgula)</label>
            <input style={{ ...s.input, marginBottom: 12 }} placeholder="xxxxxxxxxxxxxxxxxxxxxxxx, yyyyyyyy" value={bufferProfiles} onChange={(e) => setBufferProfiles(e.target.value)} />
            <div style={{ fontSize: 11, color: "#555550", lineHeight: 1.7 }}>
              Access Token: buffer.com → Settings → Apps → Access Token.<br />
              Profile IDs: buffer.com/manage → selecione o canal → o ID está na URL.
            </div>
            <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <div style={s.dot(!!bufferToken && !!bufferProfiles)} />
              <span style={{ fontSize: 11, color: "#888880" }}>
                {bufferToken && bufferProfiles ? "Configurado — pronto para agendar" : "Preencha token e profile IDs para ativar"}
              </span>
            </div>
          </div>

          {/* PINTEREST */}
          <div style={s.intCard}>
            <div style={s.intTitle}>📌 Pinterest</div>
            <div style={s.intSub}>Pins são gerados com board de destino, texto e descrição prontos. Para automação de upload, use o Tailwind com os textos gerados aqui.</div>
            <div style={{ fontSize: 13, color: "#e8e8e0", lineHeight: 1.8 }}>
              <strong>Fluxo recomendado:</strong><br />
              1. Gere os Pins no estúdio (formato Pinterest)<br />
              2. Salve no Notion via "salvar no Notion"<br />
              3. No Tailwind, conecte ao Notion e use os textos gerados como descrição<br />
              4. Faça upload da imagem no Tailwind e agende para o board especificado
            </div>
            <div style={{ marginTop: 12, padding: "10px 14px", background: "rgba(224,96,112,0.06)", border: "1px solid rgba(224,96,112,0.2)", borderRadius: 6, fontSize: 11, color: "#e06070" }}>
              A API do Pinterest para upload de Pins requer conta Business aprovada e revisão de app. O fluxo Notion → Tailwind é mais confiável para o volume desta operação.
            </div>
          </div>

          {/* DATE */}
          <div style={s.intCard}>
            <div style={s.intTitle}>📆 Data de Publicação</div>
            <div style={s.intSub}>Usada para agendamento no Buffer e como metadado no Notion.</div>
            <input type="date" style={s.input} value={publishDate} onChange={(e) => setPublishDate(e.target.value)} />
          </div>
        </div>
      )}

      {/* HOOKS TAB */}
      {tab === "ganchos" && (
        <div style={{ padding: 32, maxWidth: 700 }}>
          <div style={{ fontSize: 22, fontFamily: "Georgia, serif", marginBottom: 6 }}>Biblioteca de Ganchos</div>
          <div style={{ fontSize: 12, color: "#888880", marginBottom: 32, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }}>5 formatos com anatomia e exemplos</div>

          {HOOK_OPTIONS.map((h) => (
            <div key={h.id} style={{ ...s.intCard, borderColor: hook === h.id ? "#c8f53a" : "#2a2a26" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div>
                  <div style={s.intTitle}>{h.label}</div>
                  <div style={{ fontSize: 11, fontFamily: "monospace", color: "#555550", letterSpacing: 1 }}>{h.use}</div>
                </div>
                <button style={{ ...s.actionBtn("#c8f53a"), fontSize: 10 }} onClick={() => { setHook(h.id); setTab("studio"); }}>
                  usar no estúdio
                </button>
              </div>
              <div style={{ background: "#0d0d0b", border: "1px solid #2a2a26", borderLeft: "3px solid #c8f53a", borderRadius: 4, padding: "12px 16px", fontSize: 12, color: "#e8e8e0", lineHeight: 1.8, whiteSpace: "pre-wrap" }}>
                {HOOKS[h.id]}
              </div>
            </div>
          ))}

          <div style={{ ...s.intCard, borderColor: "rgba(245,168,58,0.3)" }}>
            <div style={s.intTitle}>🧊 Exemplo executado — Crise dos semicondutores</div>
            <div style={{ ...s.intSub, marginBottom: 0 }}>Gancho "O que X e Y têm em comum?" aplicado a um tema técnico complexo</div>
            <div style={{ marginTop: 12, padding: "14px 16px", background: "#0d0d0b", border: "1px solid #2a2a26", borderRadius: 4, fontSize: 13, color: "#e8e8e0", fontStyle: "italic", lineHeight: 1.8 }}>
              "O que uma pedra de gelo e o chip do seu celular têm em comum? No ritmo atual, ambos vão virar líquido antes que você termine de ler esta frase."
            </div>
            <div style={{ marginTop: 8, fontSize: 11, color: "#888880" }}>
              Elemento A (pedra de gelo) = familiar, concreto, universal. Elemento B (chip) = técnico, específico. A conexão revela o mecanismo real do superaquecimento de semicondutores sem precisar de jargão.
            </div>
          </div>
        </div>
      )}

      {/* PROMPTS TAB */}
      {tab === "prompts" && (
        <div style={{ padding: 32, maxWidth: 800 }}>
          <div style={{ fontSize: 22, fontFamily: "Georgia, serif", marginBottom: 6 }}>Prompts do Sistema</div>
          <div style={{ fontSize: 12, color: "#888880", marginBottom: 32, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }}>Prompts completos usados internamente pelo estúdio</div>

          <div style={s.intCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={s.intTitle}>Prompt Mestre — Identidade Editorial</div>
              <button style={s.actionBtn("#c8f53a")} onClick={() => { navigator.clipboard.writeText(MASTER_SYSTEM); }}>copiar</button>
            </div>
            <div style={{ background: "#0d0d0b", border: "1px solid #2a2a26", borderLeft: "3px solid #c8f53a", borderRadius: 4, padding: "12px 16px", fontSize: 12, color: "#e8e8e0", lineHeight: 1.8, whiteSpace: "pre-wrap", maxHeight: 400, overflowY: "auto" }}>
              {MASTER_SYSTEM}
            </div>
          </div>

          {Object.entries(FORMAT_PROMPTS).map(([fmt, fn]) => {
            const f = FORMATS.find((x) => x.id === fmt);
            const examplePrompt = fn("[seu tema aqui]", "fofoca", "Natureza + Clima");
            return (
              <div key={fmt} style={s.intCard}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div style={s.intTitle}>{f?.icon} Prompt {f?.label || fmt}</div>
                  <button style={s.actionBtn("#3af5a0")} onClick={() => navigator.clipboard.writeText(examplePrompt)}>copiar</button>
                </div>
                <div style={{ background: "#0d0d0b", border: "1px solid #2a2a26", borderLeft: "3px solid #3af5a0", borderRadius: 4, padding: "12px 16px", fontSize: 12, color: "#e8e8e0", lineHeight: 1.8, whiteSpace: "pre-wrap", maxHeight: 300, overflowY: "auto" }}>
                  {examplePrompt}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
        textarea:focus, input:focus { border-color: #c8f53a !important; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #0a0a08; }
        ::-webkit-scrollbar-thumb { background: #2a2a26; border-radius: 2px; }
      `}</style>
    </div>
  );
}
