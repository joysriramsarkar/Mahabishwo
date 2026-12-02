/**
 * Guided cinematic tour — a short, hand-authored journey through every scale.
 * The card is intentionally non-modal so the user can keep orbiting while
 * reading; keyboard and progress dots make it fully navigable.
 */
import { focusSoon, rememberFocus, restoreFocus } from '../utils/a11y';

interface TourStep {
  preset: string;
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  {
    preset: 'god-eye',
    title: 'পর্যবেক্ষণযোগ্য মহাবিশ্ব (৯৩ বিলিয়ন আলোকবর্ষ)',
    body: 'শুরু করছি ৯৩ বিলিয়ন আলোকবর্ষের সম্পূর্ণ দৃশ্যমান মহাবিশ্ব থেকে — যেখানে CfA2, স্লোয়ান ও হারকিউলিস গ্রেট ওয়াল, বিশাল কোয়াসার গ্রুপ (Huge-LQG), ডার্ক-ম্যাটার বুলেট ক্লাস্টার, আদি JADES-GS-z14-0 ছায়াপথ এবং প্ল্যাঙ্ক CMB দিগন্ত একত্রে বিরাজমান।',
  },
  {
    preset: 'cosmic-web',
    title: 'কসমিক ওয়েব ও ১২টি সুপারক্লাস্টার',
    body: 'নিচে নামলে দেখা যায় ল্যানিয়াকিয়া, শ্যাপলি, সরস্বতী, ভেলা, হোরোলজিয়াম ও পার্সিয়াস-পাইসিস সুপারক্লাস্টারের মাকড়সার জাল, গ্রেট অ্যাট্রাক্টরের মহাকর্ষীয় প্রবাহ এবং বুটিস মহাশূন্যতা।',
  },
  {
    preset: 'local-group',
    title: 'লোকাল গ্রুপ ও নিকটবর্তী ছায়াপথ',
    body: 'আমাদের আকাশগঙ্গা ও অ্যান্ড্রোমিডা ছাড়াও এখানে রয়েছে ত্রিভুজ (M33), তারানতুলা নীহারিকাসমৃদ্ধ LMC/SMC, স্টারবার্স্ট সিগার গ্যালাক্সি (M82), সেন্টরাস এ রেডিও জেট এবং ভার্গো ক্লাস্টারের দৈত্যাকার M87।',
  },
  {
    preset: 'collision',
    title: 'আকাশগঙ্গা–অ্যান্ড্রোমিডা সংঘর্ষ (AI ফিজিক্স)',
    body: 'প্রায় ৪.৫ বিলিয়ন বছর পর আমাদের আকাশগঙ্গা ও অ্যান্ড্রোমিডা মিলিত হয়ে মিল্কোমিডা তৈরি করবে। এখানে ONNX Runtime Web-এ চলা নিউরাল গ্র্যাভিটি মডেল ১০,০০০ তারার টাইডাল টেইল রিয়েল-টাইমে হিসাব করছে।',
  },
  {
    preset: 'milky-way',
    title: 'আকাশগঙ্গার সর্পিল বাহু ও তারকা-নার্সারি',
    body: '১ লক্ষ আলোকবর্ষ বিস্তৃত আকাশগঙ্গার কেন্দ্রে আছে স্যাজিটেরিয়াস এ* ব্ল্যাক হোল, আর কালপুরুষ ও ক্যারিনা বাহুতে জ্বলছে ওরিয়ন (M42), ক্যারিনা নীহারিকা, সৃষ্টির স্তম্ভ (M16) ও ওমেগা সেন্টরি।',
  },
  {
    preset: 'fermi-bubbles',
    title: 'আকাশগঙ্গার ৫০,০০০ আলোকবর্ষের ফার্মি বাবল',
    body: 'আকাশগঙ্গার কেন্দ্রের উপরে ও নিচে প্রসারিত ৫০,০০০ আলোকবর্ষ লম্বা দুটি বিশাল গামা-রে ও এক্স-রে বুদ্বুদ (Fermi Bubbles), যা অতীতের প্রবল কেন্দ্রীয় বিস্ফোরণের সাক্ষ্য বহন করছে।',
  },
  {
    preset: 'solar',
    title: 'সৌরজগৎ, বামন গ্রহ ও মহাকাশযান',
    body: 'সূর্যকে কেন্দ্র করে ৮টি গ্রহ, ৫টি বামন গ্রহ (প্লুটো, সেরেস, এরিস, হাউমিয়া, মাকেমাকে), প্রধান গ্রহাণু বলয় এবং ১৬৬ AU দূরের ভয়েজার ১, JWST ও পার্কার সোলার প্রোব প্রদক্ষিণ করছে।',
  },
  {
    preset: 'halley-comet',
    title: 'হ্যালির ধূমকেতু (1P/Halley) ও দ্বৈত লেজ',
    body: 'প্রতি ৭৫.৩ বছরে সূর্যের কাছে ছুটে আসা ১৫×৮ কিমি বরফ-নিউক্লিয়াসের বিখ্যাত ধূমকেতু; সৌর বায়ুর চাপে এর থেকে সোজা নীল আয়ন-লেজ ও বাঁকা সোনালি ধূলি-লেজ নির্গত হয়।',
  },
  {
    preset: 'kuiper-belt',
    title: 'কুইপার বেল্ট (৩০–৫০ AU) ও ওর্ট ক্লাউড',
    body: 'নেপচুনের কক্ষপথের বাইরে ৩০ থেকে ৫০ AU জুড়ে বিস্তৃত বরফ-বলয় কুইপার বেল্ট—যেখানে প্লুটো, হাউমিয়া ও মাকেমাকে ঘুরছে; তারও বাইরে রয়েছে ওর্ট ক্লাউডের গোলাকার খোলস।',
  },
  {
    preset: 'saturn',
    title: 'শনির জ্যোতির্ময় বলয় ও টাইটান–এনসেলাডাস উপগ্রহ',
    body: 'লক্ষ কোটি বরফখণ্ডে গড়া A/B/C বলয় ও ক্যাসিনি ফাঁক ঘিরে ঘুরছে বায়ুমণ্ডলযুক্ত উপগ্রহ টাইটান ও জলের ফোয়ারা ছড়ানো বরফাচ্ছন্ন এনসেলাডাস।',
  },
  {
    preset: 'pluto',
    title: 'প্লুটো — স্পুটনিক প্ল্যানিশিয়া বামন গ্রহ',
    body: 'নাইট্রোজেন হিমবাহের হৃদয়াকৃতি স্পুটনিক সমভূমি, লালচে থোলিন মেরু ও বিশাল সহচর শ্যারনসহ কুইপার বেল্টের সবচেয়ে বিখ্যাত বামন গ্রহ।',
  },
  {
    preset: 'crab-pulsar',
    title: 'ক্র্যাব পালসার — সেকেন্ডে ৩০.২ বার ঘূর্ণন',
    body: '১০৫৪ খ্রিস্টাব্দের সুপারনোভা বিস্ফোরণের অবশেষ মাত্র ২০ কিমি ব্যাসের নিউট্রন তারা, যা প্রতি ৩৩ মিলিসেকেন্ডে একপাক ঘুরে তীব্র তড়িৎচৌম্বক রশ্মি ছড়াচ্ছে।',
  },
  {
    preset: 'cygnus-x1',
    title: 'সিগনাস X-1 — নাক্ষত্রিক ব্ল্যাক হোল বাইনারি',
    body: 'প্রায় ২১.২ সৌরভরের এই ব্ল্যাক হোলটি তার নীল সুপারজায়ান্ট সঙ্গী HDE 226868 থেকে গ্যাস টেনে উত্তপ্ত এক্স-রে অ্যাক্রিশন ডিস্ক তৈরি করছে।',
  },
  {
    preset: 'earth-gods-eye',
    title: 'পৃথিবী ও চাঁদ — গড’স আই ভিউ',
    body: 'আমাদের জীবন্ত নীল গ্রহ। সূর্যালোকিত সমুদ্র ও মেঘমালা, মেরুজ্যোতি, ঘূর্ণায়মান আন্তর্জাতিক মহাকাশ স্টেশন (ISS) ও চাঁদ—আর পেছনে পুরো ৯৩ বিলিয়ন আলোকবর্ষের মহাবিশ্ব।',
  },
];

export class Tour {
  private host: HTMLElement | null;
  private navigate: (preset: string) => void;
  private index = 0;
  private open = false;
  private restoreTo: HTMLElement | null = null;

  constructor(navigate: (preset: string) => void) {
    this.navigate = navigate;
    this.host = document.getElementById('tour-panel');
    window.addEventListener('keydown', this.handleKeydown);
  }

  public get isOpen(): boolean {
    return this.open;
  }

  public start(): void {
    if (!this.host) return;
    this.restoreTo = rememberFocus();
    this.open = true;
    this.index = 0;
    this.host.classList.remove('hidden');
    this.render();
    this.applyStep();
    focusSoon(this.host.querySelector<HTMLElement>('#tour-next'));
  }

  public close(): void {
    if (!this.open) return;
    this.open = false;
    this.host?.classList.add('hidden');
    restoreFocus(this.restoreTo);
    this.restoreTo = null;
  }

  public next(): void {
    if (!this.open) return;
    if (this.index >= STEPS.length - 1) {
      this.close();
      return;
    }
    this.index += 1;
    this.render();
    this.applyStep();
  }

  public prev(): void {
    if (!this.open || this.index === 0) return;
    this.index -= 1;
    this.render();
    this.applyStep();
  }

  private applyStep(): void {
    this.navigate(STEPS[this.index].preset);
  }

  private render(): void {
    if (!this.host) return;
    const step = STEPS[this.index];
    const total = STEPS.length;
    const isLast = this.index === total - 1;

    this.host.innerHTML = `
      <div class="glass-panel rounded-2xl p-4 shadow-2xl border border-sky-400/25">
        <div class="flex items-center justify-between gap-3 pb-2 border-b border-white/10">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-base" aria-hidden="true">🎬</span>
            <span class="text-[11px] font-semibold uppercase tracking-wider text-sky-300">গাইডেড ট্যুর</span>
            <span class="text-[10px] text-slate-400">ধাপ ${this.index + 1} / ${total}</span>
          </div>
          <button id="tour-close" type="button" aria-label="ট্যুর বন্ধ করুন"
            class="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white text-xs">✕</button>
        </div>

        <div aria-live="polite">
          <h2 id="tour-title" class="mt-2.5 text-sm font-bold text-white">${step.title}</h2>
          <p class="mt-1 text-xs text-slate-300 leading-relaxed">${step.body}</p>
        </div>

        <div class="mt-3 flex items-center gap-2">
          <div class="flex items-center gap-1.5" role="group" aria-label="ট্যুরের ধাপ">
            ${STEPS.map(
              (s, i) => `
              <button type="button" data-step="${i}"
                aria-label="ধাপ ${i + 1}: ${s.title}" ${i === this.index ? 'aria-current="step"' : ''}
                class="tour-dot w-2.5 h-2.5 rounded-full transition ${
                  i === this.index ? 'bg-sky-400 scale-125' : 'bg-white/25 hover:bg-white/50'
                }"></button>`
            ).join('')}
          </div>

          <div class="ml-auto flex items-center gap-1.5">
            <button id="tour-prev" type="button" ${this.index === 0 ? 'disabled' : ''}
              class="px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition
                ${this.index === 0
                  ? 'bg-white/5 border-white/5 text-slate-500 cursor-not-allowed'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15'}">
              ← আগের
            </button>
            <button id="tour-next" type="button"
              class="px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition
                bg-sky-500/25 border-sky-400/50 text-sky-50 hover:bg-sky-500/40">
              ${isLast ? 'শেষ করুন' : 'পরের →'}
            </button>
          </div>
        </div>
      </div>
    `;

    this.host.querySelector('#tour-close')?.addEventListener('click', () => this.close());
    this.host.querySelector('#tour-prev')?.addEventListener('click', () => this.prev());
    this.host.querySelector('#tour-next')?.addEventListener('click', () => this.next());
    this.host.querySelectorAll<HTMLElement>('.tour-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        const target = Number(dot.dataset.step);
        if (!Number.isFinite(target) || target === this.index) return;
        this.index = Math.max(0, Math.min(STEPS.length - 1, target));
        this.render();
        this.applyStep();
      });
    });
  }

  private handleKeydown = (event: KeyboardEvent): void => {
    if (!this.open) return;
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.prev();
    }
  };
}
