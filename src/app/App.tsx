import { useState, useRef, useEffect, useCallback } from "react";
import {
  BrandRow, SelectTile, FeedbackButtons, Results,
  ProviderCard, FacilityCard, MOCK_DATA, type PlanOption,
} from "../imports/components";

type ChatItem =
  | { id: string; kind: "typing" }
  | { id: string; kind: "ai"; text: string }
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "component"; branded: boolean; node: React.ReactNode };

const MOCK_USER = { name: "Mary", zip: "06002" };

const FLOW_ANNO = [
  { title: "Greeting + scoping", body: "The assistant frames its capability (provider search within the member's plan) and asks for the first slot: location." },
  { title: "User provides location", body: "Zip becomes the geo filter for the network lookup. Free-text entry; no component needed." },
  { title: "Plan disambiguation", body: "The assistant can't resolve network status without a plan. Instead of asking an open question, it renders a Select Tile group - constrained input, single tap.", comp: "Select Tile" },
  { title: "Confirmation + handoff", body: "The assistant echoes the selection (plan), states the retrieval strategy (plan + location + specialty), then hands off to the results component." },
  { title: "In-network results", body: "Provider cards rendered from the mock provider objects. The List/Map segmented toggle switches presentation without re-fetching - same data, two views.", comp: "Results container" },
  { title: "Outcome check", body: "A lightweight satisfaction probe closes the loop: 'Were you able to find the care you are looking for?' Yes/No feeds the Takeaways tab and analytics." },
];

const COMP_DOCS = [
  { name: "Select Tile", what: "Constrained single-select input rendered inside an assistant turn.", data: "{prompt, category, options[{id,label,full?}], onSelect}", notes: ["Radio semantics (role=radiogroup / radio) for accessibility", "Locks after selection - the chat transcript stays truthful", "Full-width tile variant for escape hatches ('Not sure')"] },
  { name: "Provider Card", what: "Single provider result: identity, proximity, specialties, one CTA.", data: "{category, name, address, distance, specialties, initials}", notes: ["Category header row doubles as the map-pin label in map view", "Address truncates with ellipsis at narrow widths", "One CTA only - 'View provider details' keeps decision cost low"] },
  { name: "Results container", what: "Wrapper for N provider cards with a List / Map segmented toggle.", data: "{providers:[ProviderCard data + map:{x,y}]}", notes: ["Same objects power both views - no re-fetch on toggle", "Mobile: vertical card stack; desktop: horizontal snap-scroll row", "Map pins are numbered; tapping a pin swaps the anchored card"] },
];

function TypingDots() {
  return (
    <div className="mb-[18px] flex items-center gap-1.5">
      <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#232323] text-[11px] text-white">*</span>
      {[0,1,2].map((i) => <span key={i} className="h-[7px] w-[7px] rounded-full bg-[#b9b7b4]" style={{ opacity: i===0?1:i===1?0.7:0.4 }} />)}
    </div>
  );
}

function AnnotationPanel({ annoTab, setAnnoTab, currentStep, activeComp }: { annoTab: "flow"|"comp"; setAnnoTab: (t:"flow"|"comp")=>void; currentStep: number; activeComp: string|null }) {
  return (
    <aside className="flex w-[340px] shrink-0 flex-col border-l border-[#e4e2df] bg-white">
      <div className="flex border-b border-[#e4e2df]">
        {(["flow","comp"] as const).map((t) => (
          <button key={t} onClick={() => setAnnoTab(t)}
            className={["flex-1 cursor-pointer border-b-2 border-transparent py-3 text-[12.5px] font-extrabold uppercase tracking-wide", annoTab===t ? "border-[#1e1e1e] text-[#1e1e1e]" : "text-[#8a8a8a]"].join(" ")}>
            {t==="flow" ? "1 · Scenario flow" : "2 · Component usage"}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {annoTab==="flow" ? FLOW_ANNO.map((s,i) => (
          <div key={i} className={["mb-2.5 cursor-default rounded-xl border p-3 text-[13px] leading-relaxed text-[#555]", i===currentStep ? "border-[#1e1e1e] bg-[#faf9f7]" : "border-[#e4e2df]"].join(" ")}>
            <div className="mb-1 flex items-baseline gap-2 text-[13px] font-extrabold text-[#1e1e1e]">
              <span className="text-[11px] text-[#8a8a8a]">{String(i+1).padStart(2,"0")}</span>{s.title}
            </div>
            {s.body}
            {s.comp && <span className="mt-1.5 inline-block rounded-[5px] bg-[#efedeb] px-1.5 py-[3px] text-[10.5px] font-extrabold uppercase tracking-wide text-[#555]">Component: {s.comp}</span>}
          </div>
        )) : COMP_DOCS.map((c) => (
          <div key={c.name} className={["mb-2.5 rounded-xl border p-3 text-[12.5px] leading-relaxed text-[#555]", c.name===activeComp ? "border-[#1e1e1e] bg-[#faf9f7]" : "border-[#e4e2df]"].join(" ")}>
            <h3 className="mb-1 text-[13.5px] font-extrabold text-[#1e1e1e]">{c.name}</h3>
            {c.what}<br /><br />
            <strong>Data object:</strong> <code className="rounded bg-[#f2f1ef] px-1 font-mono text-[11px]">{c.data}</code>
            <ul className="mt-1.5 list-disc pl-4">{c.notes.map((n) => <li key={n} className="mb-0.5">{n}</li>)}</ul>
          </div>
        ))}
      </div>
    </aside>
  );
}

function LibraryCanvas() {
  const Spec = ({ children }: { children: React.ReactNode }) => (
    <div className="max-w-[680px] rounded-xl border border-dashed border-[#c9c7c4] bg-[#f5f4f2] p-5">{children}</div>
  );
  const Item = ({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) => (
    <div className="mb-7">
      <div className="mb-0.5 text-[14px] font-extrabold text-[#1e1e1e]">{title}</div>
      <div className="mb-3 text-[12.5px] text-[#555]">{desc}</div>
      <Spec>{children}</Spec>
    </div>
  );
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="mb-9">
      <h2 className="mb-4 border-b border-[#e4e2df] pb-2 text-[12px] font-extrabold uppercase tracking-widest text-[#8a8a8a]">{title}</h2>
      {children}
    </div>
  );
  return (
    <div className="w-full max-w-[820px] self-start px-1 pb-10 pt-2">
      <Section title="1 · Components">
        <Item title="Card 1 - Provider" desc="Individual provider result: identity, proximity, specialties, single CTA.">
          <div className="max-w-[340px]"><ProviderCard provider={MOCK_DATA.providers[0]} /></div>
        </Item>
        <Item title="Card 2 - Facility" desc="Facility result: numbered header, linked name, phone, plan line, myCigna CTA.">
          <div className="max-w-[340px]"><FacilityCard facility={MOCK_DATA.facility} /></div>
        </Item>
        <Item title="Feedback Buttons" desc="Outcome check: Yes/No pills with thumbs."><FeedbackButtons /></Item>
        <Item title="Brand Row" desc="Branded response header: logo chip, brand name, per-response thumbs feedback."><BrandRow brand={MOCK_DATA.brand} /></Item>
      </Section>
      <Section title="2 · Patterns">
        <Item title="Select Tile" desc="Constrained single-select group inside an assistant turn; locks after selection.">
          <SelectTile prompt={`Please select a plan in ${MOCK_USER.zip}`} category="Medical Plans" options={MOCK_DATA.plans} onSelect={() => {}} />
        </Item>
        <Item title="List / Map View" desc="Results container with List / Map segmented toggle.">
          <Results providers={MOCK_DATA.providers} />
        </Item>
      </Section>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<"flow"|"library">("flow");
  const [device, setDevice] = useState<"mobile"|"desktop">("mobile");
  const [annoVisible, setAnnoVisible] = useState(true);
  const [annoTab, setAnnoTab] = useState<"flow"|"comp">("flow");
  const [auto, setAuto] = useState(false);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [activeComp, setActiveComp] = useState<string|null>(null);
  const [runKey, setRunKey] = useState(0);

  const autoRef = useRef(false); autoRef.current = auto;
  const planLabelRef = useRef<string|null>(null);
  const itemsRef = useRef<ChatItem[]>([]);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const processStepRef = useRef<(idx:number)=>void>(()=>{});

  const uid = () => Math.random().toString(36).slice(2);
  const later = useCallback((fn:()=>void, ms:number) => { const t=setTimeout(fn,ms); timersRef.current.push(t); }, []);
  const addMsg = useCallback((item:ChatItem) => { itemsRef.current=[...itemsRef.current,item]; setItems([...itemsRef.current]); }, []);
  const removeMsg = useCallback((id:string) => { itemsRef.current=itemsRef.current.filter(m=>m.id!==id); setItems([...itemsRef.current]); }, []);
  const setCompAnno = useCallback((name:string) => { setActiveComp(name); setAnnoTab("comp"); }, []);

  useEffect(() => { const el=chatScrollRef.current; if(el) el.scrollTop=el.scrollHeight; }, [items]);

  const processStep = useCallback((idx:number) => {
    type S = {type:"ai";text:string|(()=>string)} | {type:"user";text:string} | {type:"component";component:"selectTile"|"results"|"careCheck"};
    const FLOW: S[] = [
      { type:"ai", text:`Hi ${MOCK_USER.name}, I'm your healthcare assistant. I can help you with finding the right provider within your health insurance plan.\n\nLet's start with your zipcode.` },
      { type:"user", text:`My zipcode is ${MOCK_USER.zip}` },
      { type:"component", component:"selectTile" },
      { type:"ai", text:()=>`You picked ${planLabelRef.current}. I'll use the plan information, your location and look for the PCP speciality to find in-network providers.\n\nHere are a few in-network options to start:` },
      { type:"component", component:"results" },
      { type:"component", component:"careCheck" },
    ];
    if (idx>=FLOW.length) return;
    setCurrentStep(idx);
    const step=FLOW[idx];
    const advance=()=>later(()=>processStepRef.current(idx+1), autoRef.current?1100:800);
    if (step.type==="ai") {
      const tid=uid(); addMsg({id:tid,kind:"typing"});
      later(()=>{ removeMsg(tid); addMsg({id:uid(),kind:"ai",text:typeof step.text==="function"?step.text():step.text}); advance(); }, 700);
    } else if (step.type==="user") {
      later(()=>{ addMsg({id:uid(),kind:"user",text:step.text}); advance(); }, autoRef.current?900:500);
    } else if (step.component==="selectTile") {
      const tid=uid(); addMsg({id:tid,kind:"typing"});
      later(()=>{ removeMsg(tid); addMsg({id:uid(),kind:"component",branded:true,node:(
        <SelectTile prompt={`Please select a plan in ${MOCK_USER.zip}`} category="Medical Plans" options={MOCK_DATA.plans}
          onSelect={(opt:PlanOption)=>{ planLabelRef.current=opt.label; setCompAnno("Select Tile"); advance(); }} />
      )}); setCompAnno("Select Tile"); }, 700);
    } else if (step.component==="results") {
      const tid=uid(); addMsg({id:tid,kind:"typing"});
      later(()=>{ removeMsg(tid); addMsg({id:uid(),kind:"component",branded:true,node:(
        <Results providers={MOCK_DATA.providers} onViewDetails={(p)=>alert(`(Prototype) Provider detail page for ${p.name}`)} />
      )}); setCompAnno("Provider Card"); advance(); }, 700);
    } else if (step.component==="careCheck") {
      later(()=>{ addMsg({id:uid(),kind:"component",branded:false,node:<FeedbackButtons />}); }, 400);
    }
  }, [later, addMsg, removeMsg, setCompAnno]);

  useEffect(()=>{ processStepRef.current=processStep; },[processStep]);

  const startFlow = useCallback(()=>{
    timersRef.current.forEach(clearTimeout); timersRef.current=[];
    itemsRef.current=[]; planLabelRef.current=null;
    setItems([]); setCurrentStep(0); setActiveComp(null);
    later(()=>processStepRef.current(0), 150);
  },[later]);

  useEffect(()=>{ startFlow(); },[runKey]); // eslint-disable-line

  const Btn = ({ active=false, onClick, children }: { active?:boolean; onClick?:()=>void; children:React.ReactNode }) => (
    <button onClick={onClick} className={["cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-extrabold transition-colors", active?"border-[#232323] bg-[#232323] text-white":"border-[#e4e2df] bg-white text-[#555] hover:bg-[#f2f1ef]"].join(" ")}>{children}</button>
  );
  const Group = ({ label, children }: { label:string; children:React.ReactNode }) => (
    <div className="flex items-center gap-1.5">
      {label && <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#8a8a8a]">{label}</span>}
      {children}
    </div>
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden" style={{ fontFamily:"'Nunito Sans','Segoe UI',system-ui,sans-serif" }}>
      <header className="flex flex-wrap items-center gap-3 border-b border-[#e4e2df] bg-white px-4 py-2.5">
        <h1 className="mr-2 text-[14px] font-extrabold text-[#1e1e1e]">In-Network Provider Search · Chat UI</h1>
        <Group label="View">
          <Btn active={view==="flow"} onClick={()=>setView("flow")}>Chat flow</Btn>
          <Btn active={view==="library"} onClick={()=>setView("library")}>Component set</Btn>
        </Group>
        {view==="flow" && (
          <Group label="Device">
            <Btn active={device==="mobile"} onClick={()=>{ setDevice("mobile"); setRunKey(k=>k+1); }}>Mobile</Btn>
            <Btn active={device==="desktop"} onClick={()=>{ setDevice("desktop"); setRunKey(k=>k+1); }}>Desktop</Btn>
          </Group>
        )}
        <Group label="Flow">
          <Btn onClick={()=>setRunKey(k=>k+1)}>Restart</Btn>
          <Btn active={auto} onClick={()=>setAuto(a=>!a)}>{auto ? "Auto-play on" : "Auto-play"}</Btn>
        </Group>
        <div className="flex-1" />
        <Btn active={annoVisible} onClick={()=>setAnnoVisible(v=>!v)}>Annotations</Btn>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#dcdad7] p-5">
          {view==="library" ? (
            <div className="flex h-full w-full items-start justify-center overflow-auto"><LibraryCanvas /></div>
          ) : (
            <div className={["flex flex-col overflow-hidden bg-[#f5f4f2] shadow-2xl", device==="mobile" ? "h-[800px] w-[375px] rounded-[34px] border-[6px] border-[#111]" : "h-[820px] w-[1100px] rounded-xl border border-[#e4e2df]"].join(" ")}>
              {device==="mobile" && (
                <div className="relative flex items-center justify-between px-[22px] pb-1 pt-2.5 text-[14px] font-extrabold">
                  <span>9:41</span>
                  <span className="absolute left-1/2 top-0 h-[26px] w-[120px] -translate-x-1/2 rounded-b-2xl bg-[#111]" />
                  <span className="text-[12px] tracking-widest">signals battery</span>
                </div>
              )}
              <div className="relative flex items-center justify-center gap-7 border-b border-[#e4e2df] bg-white px-[18px] py-3.5">
                <button className="absolute left-[18px] cursor-pointer text-[18px] text-[#1e1e1e]">x</button>
                <span className="border-b-2 border-[#1e1e1e] pb-1.5 text-[15px] font-extrabold">Conversation</span>
                <span className="pb-1.5 text-[15px] font-semibold text-[#8a8a8a]">Takeaways</span>
                <span className="absolute right-[18px] text-[18px] tracking-widest text-[#1e1e1e]">...</span>
              </div>
              <div ref={chatScrollRef} className={["flex-1 overflow-y-auto", device==="mobile" ? "bg-[#e9e8e6] px-4 pb-3 pt-[18px]" : "bg-[#f5f4f2] px-[15%] pb-3 pt-6"].join(" ")}>
                {items.map((item) => {
                  if (item.kind==="typing") return <TypingDots key={item.id} />;
                  if (item.kind==="ai") return (
                    <div key={item.id} className="mb-[18px]">
                      <div className="mb-1.5 flex items-center gap-2 text-[13.5px] font-extrabold">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#232323] text-[11px] text-white">*</span>
                        {MOCK_DATA.brand.name}
                      </div>
                      <div className="max-w-[560px] whitespace-pre-line text-[14.5px] leading-[1.55] text-[#1e1e1e]">{item.text}</div>
                    </div>
                  );
                  if (item.kind==="user") return (
                    <div key={item.id} className="mb-[18px] flex justify-end">
                      <div className="max-w-[75%] rounded-2xl bg-white px-[18px] py-3 text-[14.5px] shadow-sm">{item.text}</div>
                    </div>
                  );
                  return (
                    <div key={item.id} className="mb-[18px]">
                      {item.branded && <div className="mb-2.5"><BrandRow brand={MOCK_DATA.brand} /></div>}
                      {item.node}
                    </div>
                  );
                })}
              </div>
              <div className={["flex items-center gap-2.5 bg-white", device==="mobile" ? "border-t border-[#e4e2df] px-4 py-3" : "px-[15%] pb-5 pt-3.5"].join(" ")}>
                <button className="flex h-[30px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#232323] text-[18px] text-white">+</button>
                <div className="flex flex-1 items-center gap-2.5 rounded-full border border-[#e4e2df] bg-white px-4 py-2.5 shadow-sm">
                  <input className="flex-1 border-none bg-transparent text-[14px] outline-none placeholder:text-[#8a8a8a]" placeholder="Ask anything..." readOnly />
                  <span className="text-[16px]">mic</span>
                </div>
              </div>
            </div>
          )}
        </div>
        {annoVisible && <AnnotationPanel annoTab={annoTab} setAnnoTab={setAnnoTab} currentStep={currentStep} activeComp={activeComp} />}
      </div>
    </div>
  );
}
