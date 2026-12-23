/* ==========================================================================
   도토리랩 — 중앙 설정 파일
   --------------------------------------------------------------------------
   이 파일 하나만 고치면 사이트 전체에 반영됩니다. (각 페이지 수정 불필요)
   1) ADSENSE_CLIENT_ID 에 "ca-pub-..." 를 넣으면 모든 페이지 <head>에
      애드센스 스크립트가 자동 삽입되고, 광고 슬롯이 자동 생성됩니다.
   2) BLOG_BANNER 로 블로그·제휴 배너를 켜고 끌 수 있습니다.
   ========================================================================== */

window.DOTORI_CONFIG = {
  siteName: "도토리랩",
  siteTagline: "직장인 · 자취생 생활비와 세금을 30초에 계산",
  baseUrl: "https://vgpymw5zfv-star.github.io",
  author: "도토리사원",
  /* 문의는 /contact/ 무료 문의 폼으로 받습니다 (개인 이메일 노출 없음) */

  /* 계산 기준일 표기 (사이트 전 페이지 배지·푸터에 표시) */
  기준일: "2026년 12월",

  /* ----------------------------------------------------------------------
     [1] Google AdSense
     ADSENSE_CLIENT_ID: 비어 있으면 광고 코드가 전혀 삽입되지 않습니다.
       예) "ca-pub-1234567890123456"
     ADSENSE_SLOTS: 광고 단위(슬롯) ID. Auto ads만 쓸 경우 비워 두세요.
       top    → 페이지 상단(data-slot="top")
       bottom → 해설 아래(data-slot="bottom")
     ---------------------------------------------------------------------- */
  ADSENSE_CLIENT_ID: "",
  ADSENSE_SLOTS: {
    top: "",
    bottom: ""
  },

  /* ----------------------------------------------------------------------
     [1-2] Google 애널리틱스(GA4)
     GA4_ID: 비어 있으면 측정 스크립트가 전혀 삽입되지 않습니다.
       예) "G-XXXXXXXXXX" (웹 스트림 측정 ID)
     넣는 즉시 전 페이지에서 페이지뷰가 수집됩니다.
     ---------------------------------------------------------------------- */
  GA4_ID: "G-LH62DKFTZ5",

  /* ----------------------------------------------------------------------
     [2] 블로그 · 제휴 배너 (12-22 1줄 미니멀 재활성화)
     계산기 결과 아래에 노출됩니다. enabled: false 로 끌 수 있습니다.
     bySlug: 계산기 슬러그별 맞춤 배너. 매핑이 없으면 아래 기본 배너를 씁니다.
       heating  → /heating/     sme-tax   → /sme-tax/     housing  → /housing/
       rent-tax → /rent-tax/    unemployment → /unemployment/  loan → /loan/
     ---------------------------------------------------------------------- */
  BLOG_BANNER: {
    /* 12-22 재활성화 — 결과 카드 아래 1줄 미니멀 배너 (제목 한 줄 + 짧은 CTA).
       bySlug에 없으면 아래 기본 배너를 씁니다. noindex 리다이렉트 슬러그
       (ai-cost·prepayment-fee·amount-korean·career·overtime-pay)는 매핑하지 않습니다. */
    enabled: true,
    label: "도토리노트",
    title: "도토리노트 — 생활비·세금, 계산 뒤에 읽는 실전 글",
    text: "",
    href: "https://blog.naver.com/dotorisawon?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=default",
    cta: "글 보기",
    bySlug: {
      heating: { label: "도토리노트", title: "겨울 난방비 절약, 보일러 외출모드 대신 2도 낮추면?", href: "https://blog.naver.com/dotorisawon/224482027883?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=heating", cta: "글 보기" },
      "sme-tax": { label: "도토리사원 티스토리", title: "중소기업 취업자 소득세 90% 감면, 5년 경정청구 가이드", href: "https://news67.tistory.com/19?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=sme-tax", cta: "글 보기" },
      housing: { label: "도토리사원 티스토리", title: "전세 vs 월세 손익분기점, 전월세전환율 5% 실전 비교", href: "https://news67.tistory.com/20?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=housing", cta: "글 보기" },
      "rent-tax": { label: "도토리사원 티스토리", title: "집주인 동의 없이 월세 세액공제·5년 경정청구 받는 법", href: "https://news67.tistory.com/18?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=rent-tax", cta: "글 보기" },
      unemployment: { label: "도토리사원 티스토리", title: "2026 실업급여 조건·지급액·자진퇴사 예외 총정리", href: "https://news67.tistory.com/16?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=unemployment", cta: "글 보기" },
      loan: { label: "도토리사원 티스토리", title: "2026년 11월 보금자리론·주담대 조건 한눈에 보기", href: "https://news67.tistory.com/13?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=loan", cta: "글 보기" },
      "subscription-audit": { label: "도토리노트", title: "유튜브 프리미엄 라이트 가격 vs 프리미엄, 구독료 정리 기준", href: "https://blog.naver.com/dotorisawon/224484731723?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=subscription-audit", cta: "글 보기" },
      cheongyak: { label: "도토리사원 티스토리", title: "청약 가점 84점, 혼자 사는 무주택자는 54점이 한계입니다", href: "https://news67.tistory.com/44?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=cheongyak", cta: "글 보기" },
      "health-insurance": { label: "도토리사원 티스토리", title: "금융소득 2,000만원 넘으면 건보료 연 163만원부터 나옵니다", href: "https://news67.tistory.com/48?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=health-insurance", cta: "글 보기" },
      "deposit-interest": { label: "도토리사원 티스토리", title: "정기예금 금리 4%대, 1억 세후 351만원은 우대조건에서 갈립니다", href: "https://news67.tistory.com/45?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=deposit-interest", cta: "글 보기" },
      "freelance-tax": { label: "도토리사원 티스토리", title: "3.3% 원천징수 내년 2.2%, 환급 40만원이 14만원 됩니다", href: "https://news67.tistory.com/46?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=freelance-tax", cta: "글 보기" },
      electricity: { label: "도토리노트", title: "가열식 가습기 전기세, 초음파보다 한 달 1만 3,600원 더 냅니다", href: "https://blog.naver.com/dotorisawon/224510718965?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=electricity", cta: "글 보기" },
      salary: { label: "도토리사원 티스토리", title: "세금·연말정산·생활비 글 모아보기", href: "https://news67.tistory.com/?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=salary", cta: "글 보기" },
      "year-end-check": { label: "도토리사원 티스토리", title: "부양가족 인적공제 150만원, 소득 100만원 넘으면 빠집니다", href: "https://news67.tistory.com/63?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=year-end-check", cta: "글 보기" },
      "overseas-stock-tax": { label: "도토리사원 티스토리", title: "해외주식 세금, 양도세 250만원 공제는 12월 31일에 사라집니다", href: "https://news67.tistory.com/49?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=overseas-stock-tax", cta: "글 보기" },
      "year-end-refund": { label: "도토리사원 티스토리", title: "주택담보대출 이자 소득공제, 15년·고정금리면 2,000만원까지", href: "https://news67.tistory.com/66?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=year-end-refund", cta: "글 보기" },
      isa: { label: "도토리사원 티스토리", title: "2026 ISA 계좌 비과세 한도와 만기 연금 전환 세액공제 정리", href: "https://news67.tistory.com/6?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=isa", cta: "글 보기" },
      "car-tax": { label: "도토리사원 티스토리", title: "12월 자동차세 2기분 25만9,740원, 연납은 1월이 4.58%", href: "https://news67.tistory.com/29?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=car-tax", cta: "글 보기" },
      "parental-leave": { label: "도토리사원 티스토리", title: "육아휴직급여 12개월 2,310만원, 통상임금 400만원도 같습니다", href: "https://news67.tistory.com/57?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=parental-leave", cta: "글 보기" },
      "min-wage": { label: "도토리사원 티스토리", title: "포괄임금제 월급 300만원, 기본급 220만원이면 최저임금 위반입니다", href: "https://news67.tistory.com/65?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=min-wage", cta: "글 보기" },
      "broker-fee": { label: "도토리사원 티스토리", title: "부동산 복비 계산 6억 240만원, 9억 경계부터 요율이 달라집니다", href: "https://news67.tistory.com/64?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=broker-fee", cta: "글 보기" },
      "lease-check": { label: "도토리사원 티스토리", title: "전세보증보험 3억 보증료 78만원, 가입 안 되는 집 4가지", href: "https://news67.tistory.com/43?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=lease-check", cta: "글 보기" },
      transit: { label: "도토리사원 티스토리", title: "K-패스 모두의카드 vs 기후동행패스 차이, 월 교통비별 손익분기", href: "https://news67.tistory.com/21?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=transit", cta: "글 보기" },
      "annual-leave": { label: "도토리사원 티스토리", title: "12월 31일 연차 소멸, 하루 114,833원씩 사라집니다", href: "https://news67.tistory.com/34?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=annual-leave", cta: "글 보기" },
      severance: { label: "도토리사원 티스토리", title: "퇴직금 IRP 수령 vs 일시금 세금 차이, 5년·10년·20년 실수령 계산", href: "https://news67.tistory.com/22?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=severance", cta: "글 보기" },
      pension: { label: "도토리사원 티스토리", title: "국민연금 보험료 2027년 10%, 연봉 4,800만원 월 1만원 더", href: "https://news67.tistory.com/35?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=pension", cta: "글 보기" },
      "gift-tax": { label: "도토리사원 티스토리", title: "증여세 10년 합산, 12월 증여하면 485만원 더 낼 수 있습니다", href: "https://news67.tistory.com/36?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=gift-tax", cta: "글 보기" },
      "card-deduction": { label: "도토리사원 티스토리", title: "2026 연말정산 미리보기: 카드 공제 한도와 IRP 세액공제 계산", href: "https://news67.tistory.com/14?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=card-deduction", cta: "글 보기" },
      "sdm-check": { label: "도토리사원 티스토리", title: "스드메 추가금 방어, 346만원이 520만원 되는 이유", href: "https://news67.tistory.com/40?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=sdm-check", cta: "글 보기" },
      "move-in": { label: "도토리사원 티스토리", title: "전입신고 14일·임대차 신고 30일, 계약서 같이 내면 셋이 끝납니다", href: "https://news67.tistory.com/62?utm_source=dotori-lab&utm_medium=banner&utm_campaign=blog_banner&utm_content=move-in", cta: "글 보기" }
    }
  },

  /* ----------------------------------------------------------------------
     [3] 임베드(iframe) 모드
     티스토리 본문에 넣을 때 ?embed=1 로 접속하면 자동 적용됩니다.
     ---------------------------------------------------------------------- */
  EMBED: {
    queryKey: "embed",
    sourceLabel: "도토리랩 전체 보기 ↗",
    minHeight: 420
  }
};
