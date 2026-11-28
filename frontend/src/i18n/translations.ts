import type { PoiLocalized, SupportedLanguage, TourItem, ZoneItem } from "@/types/domain";

export const LANGUAGE_OPTIONS: { code: SupportedLanguage; short: string; label: string; speechLang: string }[] = [
  { code: "vi", short: "VI", label: "Tiếng Việt", speechLang: "vi-VN" },
  { code: "en", short: "EN", label: "English", speechLang: "en-US" },
  { code: "ko", short: "KO", label: "한국어", speechLang: "ko-KR" },
  { code: "zh", short: "ZH", label: "中文", speechLang: "zh-CN" },
  { code: "ja", short: "JA", label: "日本語", speechLang: "ja-JP" },
];

export interface UiDictionary {
  zoneSubtitle: string;
  trialLabel: string;
  expiredLabel: string;
  vipPassLabel: string;
  welcomeKicker: string;
  welcomeTitle: string;
  welcomeDescription: string;
  welcomeSelectLang: string;
  welcomeStartBtn: string;
  tabRadarMap: string;
  tabDirectory: string;
  tabTrails: string;
  autoTtsOn: string;
  autoTtsOff: string;
  densityOn: string;
  densityOff: string;
  simPanelBtn: string;
  simPanelTitle: string;
  simRealGps: string;
  simStartGate: string;
  simWalkPrefix: string;
  recenterTitle: string;
  zoomInTitle: string;
  zoomOutTitle: string;
  stopLabel: string;
  metersUnit: string;
  visitorsCount: (count: number) => string;
  detailsAndDirections: string;
  idleRadarMessage: string;
  gpsLiveBadge: string;
  gpsSimulatedBadge: string;
  nowPlayingLabel: string;
  loadingAudioLabel: string;
  pausedLabel: string;
  activeTrailBanner: (title: string) => string;
  clearTrailBtn: string;
  backToRadarMap: string;
  addressLabel: string;
  openingHoursLabel: string;
  priceRangeLabel: string;
  playAudioBtn: string;
  pauseAudioBtn: string;
  openGoogleMapsBtn: string;
  signatureDishesLabel: string;
  transcriptLabel: string;
  neuralVoiceTag: string;
  aboutPlaceLabel: string;
  searchPlaceholder: string;
  allCategories: string;
  viewOnMapBtn: string;
  noPlacesFound: string;
  trailsHeader: string;
  trailsSubheader: string;
  standardFreeBadge: string;
  vipCuratedBadge: string;
  stopsCount: (count: number) => string;
  minutesCount: (mins: number) => string;
  startTrailOnMapBtn: string;
  unlockVipTrailBtn: string;
  paywallKicker: string;
  paywallTitle: string;
  paywallSubtitle: string;
  paywallOneTimeFee: (amountFormatted: string) => string;
  paywallTransferMemo: string;
  paywallAutoUnlockHint: string;
  paywallVoucherLabel: string;
  paywallVoucherPlaceholder: string;
  paywallRedeemBtn: string;
  paywallCloseBtn: string;
  paywallSuccessMsg: string;
  paywallInvalidVoucher: string;
  qrUnlockSuccessTitle: string;
  qrUnlockVerifying: string;
  expandHudTitle: string;
  collapseHudTitle: string;
}

export const UI_DICT: Record<SupportedLanguage, UiDictionary> = {
  vi: {
    zoneSubtitle: "Tuyến hiện tại: Vĩnh Khánh, Q.4",
    trialLabel: "Dùng thử",
    expiredLabel: "Hết hạn 24h",
    vipPassLabel: "THẺ VIP",
    welcomeKicker: "HỆ THỐNG THUYẾT MINH TỰ ĐỘNG",
    welcomeTitle: "Khám Phá Điểm Đến Qua Radar GPS",
    welcomeDescription:
      "Không cần cài đặt hay đăng nhập. Khi bạn đi dạo đến gần mỗi điểm trên bản đồ, lời thuyết minh sẽ tự động phát theo ngôn ngữ bạn chọn.",
    welcomeSelectLang: "Ngôn ngữ hiển thị & thuyết minh:",
    welcomeStartBtn: "Mở Bản Đồ Radar & Bật Thuyết Minh",
    tabRadarMap: "Bản đồ Radar",
    tabDirectory: "Điểm đến",
    tabTrails: "Hành trình",
    autoTtsOn: "Tự phát TTS: Bật",
    autoTtsOff: "Tự phát TTS: Tắt",
    densityOn: "Mật độ: Bật",
    densityOff: "Mật độ: Tắt",
    simPanelBtn: "Mô phỏng đi bộ",
    simPanelTitle: "Chế độ vị trí (GPS thực hoặc Mô phỏng bước chân)",
    simRealGps: "Dùng GPS thực tế trên thiết bị",
    simStartGate: "Đầu đường Vĩnh Khánh (Ngoài vùng trạm)",
    simWalkPrefix: "Đi tới",
    recenterTitle: "Đưa bản đồ về vị trí hiện tại",
    zoomInTitle: "Phóng to",
    zoomOutTitle: "Thu nhỏ",
    stopLabel: "TRẠM",
    metersUnit: "m",
    visitorsCount: (n) => `${n} khách đang ghé`,
    detailsAndDirections: "Chi tiết & Chỉ đường →",
    idleRadarMessage: "Di chuyển dọc tuyến đường xanh dương để tự động nghe thuyết minh",
    gpsLiveBadge: "GPS Trực tuyến",
    gpsSimulatedBadge: "GPS Mô phỏng",
    nowPlayingLabel: "Đang phát thuyết minh",
    loadingAudioLabel: "Đang tải giọng đọc AI...",
    pausedLabel: "Đang tạm dừng",
    activeTrailBanner: (t) => `Đang dẫn đường: ${t}`,
    clearTrailBtn: "Thoát tuyến",
    backToRadarMap: "← Quay lại Bản đồ Radar",
    addressLabel: "Địa chỉ",
    openingHoursLabel: "Giờ mở cửa",
    priceRangeLabel: "Mức giá",
    playAudioBtn: "Phát thuyết minh",
    pauseAudioBtn: "Tạm dừng",
    openGoogleMapsBtn: "Chỉ đường Google Maps",
    signatureDishesLabel: "Điểm nhấn & Món đặc trưng",
    transcriptLabel: "Văn bản thuyết minh",
    neuralVoiceTag: "Giọng đọc AI chuẩn",
    aboutPlaceLabel: "Giới thiệu địa điểm",
    searchPlaceholder: "Tìm tên địa điểm hoặc món đặc sản...",
    allCategories: "Tất cả",
    viewOnMapBtn: "Xem trên Map",
    noPlacesFound: "Không tìm thấy địa điểm phù hợp.",
    trailsHeader: "Tuyến Hành Trình Chọn Lọc",
    trailsSubheader: "Chọn một hành trình để hiển thị thứ tự các trạm dừng trực tiếp trên Bản đồ Radar.",
    standardFreeBadge: "Tiêu chuẩn • Miễn phí 24h",
    vipCuratedBadge: "Hành trình Hạng VIP",
    stopsCount: (n) => `${n} trạm`,
    minutesCount: (m) => `${m} phút`,
    startTrailOnMapBtn: "Dẫn đường trên Bản đồ Radar →",
    unlockVipTrailBtn: "Nâng cấp Thẻ VIP để mở hành trình này →",
    paywallKicker: "THẺ THÀNH VIÊN VIP",
    paywallTitle: "Mở Khóa Thuyết Minh Không Giới Hạn & Tuyến VIP",
    paywallSubtitle: "Trải nghiệm trọn vẹn mọi ngôn ngữ và toàn bộ hành trình đặc biệt không giới hạn thời gian.",
    paywallOneTimeFee: (amt) => `Phí kích hoạt một lần: ${amt}`,
    paywallTransferMemo: "Nội dung CK",
    paywallAutoUnlockHint: "Màn hình sẽ tự động mở khóa ngay tức thì khi thanh toán được xác nhận.",
    paywallVoucherLabel: "Hoặc nhập mã Voucher VIP:",
    paywallVoucherPlaceholder: "Nhập mã kích hoạt...",
    paywallRedeemBtn: "Áp dụng",
    paywallCloseBtn: "Đóng",
    paywallSuccessMsg: "Kích hoạt Thẻ VIP thành công!",
    paywallInvalidVoucher: "Mã Voucher không hợp lệ hoặc đã hết lượt sử dụng.",
    qrUnlockSuccessTitle: "Đã mở khóa Thẻ VIP thành công!",
    qrUnlockVerifying: "Đang xác thực mã kích hoạt VIP...",
    expandHudTitle: "Mở rộng khung thông tin",
    collapseHudTitle: "Thu gọn khung thông tin",
  } as UiDictionary,
  en: {
    zoneSubtitle: "Active Zone: Vinh Khanh, Dist. 4",
    trialLabel: "Trial",
    expiredLabel: "Trial Ended",
    vipPassLabel: "VIP PASS",
    welcomeKicker: "AUTOMATIC AUDIO GUIDE PLATFORM",
    welcomeTitle: "Explore Landmarks via GPS Radar",
    welcomeDescription:
      "No installation or login needed. Walk near any marked stop on the map and the audio guide plays automatically in your chosen language.",
    welcomeSelectLang: "Display & Audio Language:",
    welcomeStartBtn: "Open Radar Map & Enable Audio",
    tabRadarMap: "Radar Map",
    tabDirectory: "Directory",
    tabTrails: "Trails",
    autoTtsOn: "Auto TTS: On",
    autoTtsOff: "Auto TTS: Off",
    densityOn: "Crowd: On",
    densityOff: "Crowd: Off",
    simPanelBtn: "Walk Simulator",
    simPanelTitle: "Location Source (Live Device GPS or Simulated Walk)",
    simRealGps: "Use Live Device GPS",
    simStartGate: "Gateway Entrance (Outside stop zones)",
    simWalkPrefix: "Walk to",
    recenterTitle: "Recenter on current position",
    zoomInTitle: "Zoom in",
    zoomOutTitle: "Zoom out",
    stopLabel: "STOP",
    metersUnit: "m",
    visitorsCount: (n) => `${n} visitors here`,
    detailsAndDirections: "Details & Directions →",
    idleRadarMessage: "Walk along the highlighted blue corridor for automatic audio",
    gpsLiveBadge: "GPS Live",
    gpsSimulatedBadge: "GPS Demo",
    nowPlayingLabel: "Playing Audio Guide",
    loadingAudioLabel: "Preparing Neural Voice...",
    pausedLabel: "Paused",
    activeTrailBanner: (t) => `Active Trail: ${t}`,
    clearTrailBtn: "Exit Trail",
    backToRadarMap: "← Back to Radar Map",
    addressLabel: "Address",
    openingHoursLabel: "Opening Hours",
    priceRangeLabel: "Price Range",
    playAudioBtn: "Play Audio Guide",
    pauseAudioBtn: "Pause Audio",
    openGoogleMapsBtn: "Google Maps Directions",
    signatureDishesLabel: "Highlights & Signature Dishes",
    transcriptLabel: "Audio Transcript",
    neuralVoiceTag: "Neural AI Voice",
    aboutPlaceLabel: "Overview",
    searchPlaceholder: "Search landmarks or specialties...",
    allCategories: "All",
    viewOnMapBtn: "View on Map",
    noPlacesFound: "No matching places found.",
    trailsHeader: "Curated Guided Trails",
    trailsSubheader: "Select a trail to highlight ordered stops and route lines directly on the Radar Map.",
    standardFreeBadge: "Standard • 24h Free Access",
    vipCuratedBadge: "VIP Curated Trail",
    stopsCount: (n) => `${n} stops`,
    minutesCount: (m) => `${m} min`,
    startTrailOnMapBtn: "Launch Route on Radar Map →",
    unlockVipTrailBtn: "Upgrade to VIP Pass to unlock this trail →",
    paywallKicker: "VIP MEMBERSHIP PASS",
    paywallTitle: "Unlock Unlimited Audio Guides & All VIP Trails",
    paywallSubtitle: "Enjoy unlimited multilingual audio narrations and every insider route with no time limit.",
    paywallOneTimeFee: (amt) => `One-time activation: ${amt}`,
    paywallTransferMemo: "Transfer Memo",
    paywallAutoUnlockHint: "Your screen unlocks automatically in real time as soon as payment is confirmed.",
    paywallVoucherLabel: "Or redeem a VIP Voucher code:",
    paywallVoucherPlaceholder: "Enter voucher code...",
    paywallRedeemBtn: "Redeem",
    paywallCloseBtn: "Close",
    paywallSuccessMsg: "VIP Pass activated successfully!",
    paywallInvalidVoucher: "Invalid or expired voucher code.",
    qrUnlockSuccessTitle: "VIP Pass Unlocked!",
    qrUnlockVerifying: "Verifying VIP activation token...",
    expandHudTitle: "Expand details",
    collapseHudTitle: "Collapse details",
  },
  ko: {
    zoneSubtitle: "현재 구역: 4군 빈칸 거리",
    trialLabel: "체험",
    expiredLabel: "체험 만료",
    vipPassLabel: "VIP 패스",
    welcomeKicker: "자동 오디오 투어 플랫폼",
    welcomeTitle: "GPS 레이더로 떠나는 스마트 투어",
    welcomeDescription:
      "설치나 로그인이 필요 없습니다. 지도 위의 명소 근처로 이동하면 선택한 언어로 음성 가이드가 자동 재생됩니다.",
    welcomeSelectLang: "화면 및 오디오 언어:",
    welcomeStartBtn: "레이더 지도 열기 및 음성 활성화",
    tabRadarMap: "레이더 지도",
    tabDirectory: "장소 목록",
    tabTrails: "투어 코스",
    autoTtsOn: "자동 안내: 켜짐",
    autoTtsOff: "자동 안내: 꺼짐",
    densityOn: "혼잡도: 켜짐",
    densityOff: "혼잡도: 꺼짐",
    simPanelBtn: "도보 시뮬레이터",
    simPanelTitle: "위치 모드 (실제 GPS 또는 도보 이동 시뮬레이션)",
    simRealGps: "기기 실제 GPS 사용",
    simStartGate: "거리 입구 (안내 구역 밖)",
    simWalkPrefix: "이동:",
    recenterTitle: "현재 위치로 지도 이동",
    zoomInTitle: "확대",
    zoomOutTitle: "축소",
    stopLabel: "정류장",
    metersUnit: "m",
    visitorsCount: (n) => `현재 방문객 ${n}명`,
    detailsAndDirections: "상세 정보 및 길찾기 →",
    idleRadarMessage: "파란색 투어 경로를 따라 걸으면 안내가 자동 재생됩니다",
    gpsLiveBadge: "GPS 실시간",
    gpsSimulatedBadge: "GPS 시뮬레이션",
    nowPlayingLabel: "오디오 가이드 재생 중",
    loadingAudioLabel: "AI 음성 준비 중...",
    pausedLabel: "일시정지됨",
    activeTrailBanner: (t) => `안내 중인 코스: ${t}`,
    clearTrailBtn: "코스 종료",
    backToRadarMap: "← 레이더 지도로 돌아가기",
    addressLabel: "주소",
    openingHoursLabel: "영업시간",
    priceRangeLabel: "가격대",
    playAudioBtn: "오디오 가이드 재생",
    pauseAudioBtn: "일시정지",
    openGoogleMapsBtn: "구글 지도 길찾기",
    signatureDishesLabel: "대표 메뉴 및 특징",
    transcriptLabel: "음성 가이드 대본",
    neuralVoiceTag: "AI 자연 음성",
    aboutPlaceLabel: "장소 소개",
    searchPlaceholder: "장소명 또는 대표 메뉴 검색...",
    allCategories: "전체",
    viewOnMapBtn: "지도 보기",
    noPlacesFound: "일치하는 장소가 없습니다.",
    trailsHeader: "추천 가이드 투어 코스",
    trailsSubheader: "코스를 선택하면 레이더 지도에 정류장 순서와 경로가 표시됩니다.",
    standardFreeBadge: "기본 코스 • 24시간 무료",
    vipCuratedBadge: "VIP 전용 코스",
    stopsCount: (n) => `${n}개 정류장`,
    minutesCount: (m) => `${m}분`,
    startTrailOnMapBtn: "레이더 지도에서 경로 안내 시작 →",
    unlockVipTrailBtn: "VIP 패스로 업그레이드하여 코스 열기 →",
    paywallKicker: "VIP 멤버십 패스",
    paywallTitle: "무제한 오디오 가이드 및 전체 VIP 코스 잠금 해제",
    paywallSubtitle: "시간 제한 없이 모든 다국어 음성 해설과 특별 코스를 자유롭게 이용하세요.",
    paywallOneTimeFee: (amt) => `1회 활성화 요금: ${amt}`,
    paywallTransferMemo: "입금 메모",
    paywallAutoUnlockHint: "결제가 확인되면 새로고침 없이 즉시 화면이 잠금 해제됩니다.",
    paywallVoucherLabel: "또는 VIP 바우처 코드 입력:",
    paywallVoucherPlaceholder: "바우처 코드 입력...",
    paywallRedeemBtn: "적용",
    paywallCloseBtn: "닫기",
    paywallSuccessMsg: "VIP 패스가 활성화되었습니다!",
    paywallInvalidVoucher: "유효하지 않거나 만료된 바우처 코드입니다.",
    qrUnlockSuccessTitle: "VIP 패스 활성화 완료!",
    qrUnlockVerifying: "VIP 코드를 확인하는 중...",
    expandHudTitle: "상세 펼치기",
    collapseHudTitle: "접기",
  },
  zh: {
    zoneSubtitle: "当前区域：第四郡永庆街",
    trialLabel: "试用",
    expiredLabel: "试用已满",
    vipPassLabel: "VIP 通行证",
    welcomeKicker: "智能自动语音导览平台",
    welcomeTitle: "通过 GPS 雷达探索周边站点",
    welcomeDescription:
      "无需安装或登录。当您漫步靠近地图上的各个站点时，系统将以您选择的语言自动播放语音导览。",
    welcomeSelectLang: "界面与语音语言：",
    welcomeStartBtn: "开启雷达地图与自动讲解",
    tabRadarMap: "雷达地图",
    tabDirectory: "站点名录",
    tabTrails: "精选路线",
    autoTtsOn: "自动讲解: 开",
    autoTtsOff: "自动讲解: 关",
    densityOn: "客流密度: 开",
    densityOff: "客流密度: 关",
    simPanelBtn: "漫步模拟",
    simPanelTitle: "定位来源（真实设备 GPS 或模拟步行测试）",
    simRealGps: "使用设备真实 GPS",
    simStartGate: "街区入口（站点导览范围外）",
    simWalkPrefix: "步行至",
    recenterTitle: "回到当前位置",
    zoomInTitle: "放大地图",
    zoomOutTitle: "缩小地图",
    stopLabel: "站点",
    metersUnit: "米",
    visitorsCount: (n) => `${n} 位游客在此`,
    detailsAndDirections: "详情与地图导航 →",
    idleRadarMessage: "沿蓝色高亮路线步行即可自动触发语音导览",
    gpsLiveBadge: "GPS 实时",
    gpsSimulatedBadge: "模拟定位",
    nowPlayingLabel: "正在播放语音讲解",
    loadingAudioLabel: "正在准备 AI 语音...",
    pausedLabel: "已暂停",
    activeTrailBanner: (t) => `当前路线：${t}`,
    clearTrailBtn: "退出路线",
    backToRadarMap: "← 返回雷达地图",
    addressLabel: "详细地址",
    openingHoursLabel: "营业时间",
    priceRangeLabel: "参考价格",
    playAudioBtn: "播放语音讲解",
    pauseAudioBtn: "暂停播放",
    openGoogleMapsBtn: "谷歌地图导航",
    signatureDishesLabel: "特色亮点与招牌推荐",
    transcriptLabel: "语音讲解全文",
    neuralVoiceTag: "AI 自然语音",
    aboutPlaceLabel: "站点简介",
    searchPlaceholder: "搜索站点名称或特色推荐...",
    allCategories: "全部",
    viewOnMapBtn: "地图查看",
    noPlacesFound: "未找到匹配的站点。",
    trailsHeader: "精选主题导览路线",
    trailsSubheader: "选择一条路线即可在雷达地图上直接高亮显示各站顺序与行进路径。",
    standardFreeBadge: "标准路线 • 24小时免费",
    vipCuratedBadge: "VIP 尊享路线",
    stopsCount: (n) => `${n} 个站点`,
    minutesCount: (m) => `${m} 分钟`,
    startTrailOnMapBtn: "在雷达地图上开启路线引导 →",
    unlockVipTrailBtn: "升级 VIP 通行证解锁此路线 →",
    paywallKicker: "VIP 会员通行证",
    paywallTitle: "解锁无限语音导览与全部 VIP 深度路线",
    paywallSubtitle: "不限时长畅听多语种专业讲解，解锁全部精选深度游览路线。",
    paywallOneTimeFee: (amt) => `一次性激活费用：${amt}`,
    paywallTransferMemo: "转账备注",
    paywallAutoUnlockHint: "付款确认后，当前屏幕将通过实时连接立即自动解锁。",
    paywallVoucherLabel: "或输入 VIP 兑换码：",
    paywallVoucherPlaceholder: "输入激活兑换码...",
    paywallRedeemBtn: "兑换",
    paywallCloseBtn: "关闭",
    paywallSuccessMsg: "VIP 通行证激活成功！",
    paywallInvalidVoucher: "兑换码无效或使用次数已满。",
    qrUnlockSuccessTitle: "VIP 通行证已解锁！",
    qrUnlockVerifying: "正在验证 VIP 激活码...",
    expandHudTitle: "展开面板",
    collapseHudTitle: "收起面板",
  },
  ja: {
    zoneSubtitle: "現在のエリア：4区ヴィンカイン",
    trialLabel: "体験中",
    expiredLabel: "体験終了",
    vipPassLabel: "VIPパス",
    welcomeKicker: "自動音声ガイドプラットフォーム",
    welcomeTitle: "GPSレーダーで巡るスマートガイド",
    welcomeDescription:
      "インストールやログインは不要です。地図上のスポットに近づくだけで、選択した言語の音声ガイドが自動再生されます。",
    welcomeSelectLang: "表示と音声の言語：",
    welcomeStartBtn: "レーダー地図を開いて音声をON",
    tabRadarMap: "レーダー地図",
    tabDirectory: "スポット一覧",
    tabTrails: "ガイドコース",
    autoTtsOn: "自動音声: ON",
    autoTtsOff: "自動音声: OFF",
    densityOn: "混雑度: ON",
    densityOff: "混雑度: OFF",
    simPanelBtn: "歩行デモ",
    simPanelTitle: "位置情報モード（実際のGPS または 歩行シミュレーション）",
    simRealGps: "端末の実際のGPSを使用",
    simStartGate: "エリア入口（ガイド範囲外）",
    simWalkPrefix: "移動：",
    recenterTitle: "現在地に地図を戻す",
    zoomInTitle: "拡大",
    zoomOutTitle: "縮小",
    stopLabel: "スポット",
    metersUnit: "m",
    visitorsCount: (n) => `現在 ${n} 名が滞在中`,
    detailsAndDirections: "詳細・ルート案内 →",
    idleRadarMessage: "青いハイライト通りを歩くと自動で音声ガイドが再生されます",
    gpsLiveBadge: "GPS 測位中",
    gpsSimulatedBadge: "デモ測位",
    nowPlayingLabel: "音声ガイド再生中",
    loadingAudioLabel: "AI音声を準備中...",
    pausedLabel: "一時停止中",
    activeTrailBanner: (t) => `案内中のコース：${t}`,
    clearTrailBtn: "コース終了",
    backToRadarMap: "← レーダー地図に戻る",
    addressLabel: "所在地",
    openingHoursLabel: "営業時間",
    priceRangeLabel: "価格帯",
    playAudioBtn: "音声ガイドを再生",
    pauseAudioBtn: "一時停止",
    openGoogleMapsBtn: "Googleマップで案内",
    signatureDishesLabel: "見どころ・名物料理",
    transcriptLabel: "音声ガイド原稿",
    neuralVoiceTag: "AIナチュラル音声",
    aboutPlaceLabel: "スポット概要",
    searchPlaceholder: "スポット名や名物を検索...",
    allCategories: "すべて",
    viewOnMapBtn: "地図で表示",
    noPlacesFound: "該当するスポットが見つかりません。",
    trailsHeader: "厳選ガイドコース",
    trailsSubheader: "コースを選択すると、レーダー地図上に巡回順とルートがハイライト表示されます。",
    standardFreeBadge: "スタンダード • 24時間無料",
    vipCuratedBadge: "VIP限定コース",
    stopsCount: (n) => `${n}スポット`,
    minutesCount: (m) => `${m}分`,
    startTrailOnMapBtn: "レーダー地図でルート案内を開始 →",
    unlockVipTrailBtn: "VIPパスにアップグレードして解除 →",
    paywallKicker: "VIPメンバーシップパス",
    paywallTitle: "無制限の音声ガイドと全VIPコースを解除",
    paywallSubtitle: "時間制限なしで多言語の音声ガイドとすべての特別コースをお楽しみいただけます。",
    paywallOneTimeFee: (amt) => `1回限りの有効化料金：${amt}`,
    paywallTransferMemo: "振込メモ",
    paywallAutoUnlockHint: "お支払いが確認されると、画面がリアルタイムで自動解除されます。",
    paywallVoucherLabel: "またはVIPバウチャーコードを入力：",
    paywallVoucherPlaceholder: "コードを入力...",
    paywallRedeemBtn: "適用",
    paywallCloseBtn: "閉じる",
    paywallSuccessMsg: "VIPパスが有効化されました！",
    paywallInvalidVoucher: "無効または期限切れのコードです。",
    qrUnlockSuccessTitle: "VIPパスが解除されました！",
    qrUnlockVerifying: "VIP有効化コードを確認中...",
    expandHudTitle: "詳細を開く",
    collapseHudTitle: "折りたたむ",
  } as UiDictionary,
};

/**
 * Translates category tags cleanly across all 5 languages so no raw Vietnamese badge leaks.
 */
const CATEGORY_TRANSLATIONS: Record<string, Record<SupportedLanguage, string>> = {
  "Ốc & Hải sản": {
    vi: "Ốc & Hải sản",
    en: "Snails & Seafood",
    ko: "패류 & 해산물",
    zh: "螺类与海鲜",
    ja: "貝・シーフード",
  },
  "Đồ nướng & Xiên que": {
    vi: "Đồ nướng & Xiên que",
    en: "Charcoal Grill & Skewers",
    ko: "숯불구이 & 꼬치",
    zh: "炭火烧烤与串烧",
    ja: "炭火焼き・串焼き",
  },
  "Lẩu & Nướng": {
    vi: "Lẩu & Nướng",
    en: "Hotpot & Grill",
    ko: "전골 & 구이",
    zh: "火锅与烧烤",
    ja: "鍋＆グリル",
  },
  "Món Nhật Đường Phố": {
    vi: "Món Nhật Đường Phố",
    en: "Street Izakaya",
    ko: "스트리트 이자카야",
    zh: "街头日式料理",
    ja: "屋台イザカヤ",
  },
};

export function localizeCategory(rawCategory: string, lang: SupportedLanguage): string {
  const entry = CATEGORY_TRANSLATIONS[rawCategory];
  if (entry) return entry[lang];
  return rawCategory;
}

/**
 * Formats Vietnamese price strings ("80.000đ - 220.000đ") cleanly for international visitors.
 */
export function localizePriceRange(rawPrice: string, lang: SupportedLanguage): string {
  if (!rawPrice || lang === "vi") return rawPrice;
  const converted = rawPrice.replace(/\.000\s*đ/gi, "k").replace(/đ/gi, "").trim();
  const suffix = lang === "zh" ? "越南盾" : "VND";
  return `${converted} ${suffix}`;
}

/**
 * Fallback multilingual content for seeded POIs if Admin hasn't run auto-translate for ko/zh/ja yet,
 * guaranteeing 100% localized display out-of-the-box while always preferring live CMS translations!
 */
const SEED_POI_FALLBACKS: Record<
  string,
  Partial<
    Record<
      SupportedLanguage,
      { name: string; specialty: string; address: string; description: string; script: string }
    >
  >
> = {
  "Ốc Đào 2 Vĩnh Khánh": {
    zh: {
      name: "阿桃螺店 2 (Ốc Đào 2)",
      specialty: "椰汁炒泥螺、蒜香黄油鱿鱼嘴、香茅蒸蛤蜊",
      address: "胡志明市第四郡永庆街 232/123号",
      description: "西贡极具人气的传统螺店，拥有五十余种浓郁酱汁，配热脆法棍堪称一绝。",
      script: "您已进入阿桃螺店2导览范围。招牌椰汁炒泥螺与金黄蒜香黄油鱿鱼嘴蘸脆皮法棍令人回味无穷。",
    },
    ja: {
      name: "オック・ダオ 2",
      specialty: "巻貝のココナッツミルク炒め、イカ口のガーリックバター、アサリのレモングラス蒸し",
      address: "ホーチミン市4区ヴィンカイン通り 232/123",
      description: "50種類以上の濃厚なソースが自慢の老舗貝料理店。焼きたてのバゲットと相性抜群です。",
      script: "オック・ダオ2の付近に到着しました。クリーミーなココナッツ炒めと黄金色のガーリックバターソースをサクサクのバゲットと一緒にお楽しみください。",
    },
  },
  "Ốc Vũ Quận 4": {
    ko: {
      name: "옥 부 해산물",
      specialty: "모닝글로리 맛조개볶음, 사테 피조개, 치즈 굴구이",
      address: "호찌민시 4군 빈칸 거리 37",
      description: "빈칸 거리 중심부의 넓은 좌석과 합리적인 가격으로 현지 젊은 층에게 사랑받는 명소입니다.",
      script: "전방에 위치한 옥 부는 현지인들에게 인기 있는 해산물 맛집입니다. 마늘 공심채 맛조개볶음과 고소한 치즈 굴구이가 따끈하게 제공됩니다.",
    },
    zh: {
      name: "阿武海鲜螺店 (Ốc Vũ)",
      specialty: "空心菜炒蛏子、沙爹炒血蚶、芝士烤生蚝",
      address: "胡志明市第四郡永庆街 37号",
      description: "位于永庆街正街的宽敞海鲜排档，菜品丰富且价格亲民。",
      script: "前方是深受当地年轻人喜爱的阿武螺店，蒜香空心菜炒蛏子与浓郁芝士烤生蚝皆现点现做。",
    },
    ja: {
      name: "オック・ヴー シーフード",
      specialty: "マテ貝の空芯菜炒め、赤貝のサテ炒め、牡蠣のチーズ焼き",
      address: "ホーチミン市4区ヴィンカイン通り 37",
      description: "通りに面した開放적인空間で、手頃な価格の炒めたて海鮮料理を楽しめる人気店です。",
      script: "前方のオック・ヴーは地元の若者に人気のスポットです。ガーリック空芯菜と炒めたマテ貝や濃厚な牡蠣のチーズ焼きを熱々でどうぞ。",
    },
  },
  "Ốc Thảo Vĩnh Khánh": {
    ko: {
      name: "옥 타오 빈칸",
      specialty: "솔티드에그 크랩, 파기름 피조개구이, 태국식 조개찜",
      address: "호찌민시 4군 빈칸 거리 383",
      description: "수조에서 바로 건진 신선한 해산물과 고소한 솔티드에그 게 요리로 유명합니다.",
      script: "옥 타오 빈칸에 오신 것을 환영합니다. 진하고 부드러운 솔티드에그 크랩과 새콤매콤한 태국식 조개찜이 특히 유명합니다.",
    },
    zh: {
      name: "阿草螺店 (Ốc Thảo)",
      specialty: "咸蛋黄炒蟹、葱油烤毛蚶、泰式酸辣蒸蛤蜊",
      address: "胡志明市第四郡永庆街 383号",
      description: "鲜活海鲜现挑现做，以绵密咸蛋黄蟹与酸辣开胃的泰式蒸蛤蜊著称。",
      script: "欢迎来到阿草螺店。如果您喜爱浓郁咸香的咸蛋黄炒蟹与酸辣爽口的泰式蛤蜊，这里是绝佳停靠站。",
    },
    ja: {
      name: "オック・タオ ヴィンカイン",
      specialty: "塩卵ソースのカニ炒め、赤貝のネギ油焼き、タイ風アサリ蒸し",
      address: "ホーチミン市4区ヴィンカイン通り 383",
      description: "生け簀の新鮮な魚介を使った濃厚な塩卵クラブと爽やかな酸味のタイ風蒸し貝が名物です。",
      script: "オック・タオへようこそ。濃厚な塩卵ソースが絡むカニ料理とピリ辛で爽やかなタイ風アサリ蒸しは必食の一品です。",
    },
  },
  "Thế Giới Bạch Tuộc & Xiên Nướng Khói Lửa": {
    ko: {
      name: "숯불 문어 & 거리 꼬치구이",
      specialty: "사테 문어구이, 허니 닭발구이, 삼겹살 꼬치",
      address: "호찌민시 4군 빈칸 거리 412",
      description: "밤새 타오르는 숯불 위에서 구워내는 쫄깃한 사테 문어구이 전문 코너입니다.",
      script: "모퉁이에서 풍기는 고소한 숯불 향기의 주인공, 문어 및 꼬치구이 전문점입니다. 상큼한 그린칠리 소스에 찍어 먹는 사테 문어구이가 일품입니다.",
    },
    zh: {
      name: "炭火章鱼与街头串烧",
      specialty: "沙爹烤章鱼、蜜汁烤鸡爪、炭烤五花肉串",
      address: "胡志明市第四郡永庆街 412号",
      description: "整夜红火的街头炭烤档，沙爹章鱼外焦里嫩、香气四溢。",
      script: "街角扑面而来的炭火香气正是章鱼串烧档。鲜脆弹牙的蜜汁沙爹章鱼蘸青辣椒柠檬酱令人食指大动。",
    },
    ja: {
      name: "炭火焼きタコ＆屋台串グリル",
      specialty: "サテ風味タコ炭火焼き、ハニー鶏足グリル、豚バラ串",
      address: "ホーチミン市4区ヴィンカイン通り 412",
      description: "真っ赤な炭火で香ばしく焼き上げるプリプリのサテタコ焼きが名物の屋台コーナーです。",
      script: "街角から漂う香ばしい炭火の香りはタコと串焼きの専門店です。爽やかな青唐辛子ライムソースで味わうタコ焼きが絶品です。",
    },
  },
  "Lẩu Nướng Tư Vũ": {
    ko: {
      name: "뜨부 해물전골 & 테이블 구이",
      specialty: "2가지 맛 해물전골, 치즈 소고기 스테이크, 칠리 새우구이",
      address: "호찌민시 4군 빈칸 거리 468",
      description: "얼큰한 2구 해물전골과 즉석 철판구이를 함께 즐길 수 있는 활기찬 모임 명소입니다.",
      script: "뜨부 해물전골 & 구이 앞을 지나고 계십니다. 김이 모락모락 나는 매콤새콤 해물전골과 지글거리는 소고기 구이로 든든한 밤을 즐겨보세요.",
    },
    zh: {
      name: "四武海鲜火锅烧烤 (Tư Vũ)",
      specialty: "鸳鸯酸辣海鲜火锅、芝士铁板牛排、椒盐烤虾",
      address: "胡志明市第四郡永庆街 468号",
      description: "适合好友聚餐的热闹排档，兼具热气腾腾的双味海鲜锅与桌边铁板烧烤。",
      script: "您正在经过四武火锅烧烤。围坐在热气腾腾的酸辣海鲜锅与滋滋作响的烤牛肉旁，是第四郡夜宵的完美收官。",
    },
    ja: {
      name: "トゥヴー海鮮鍋＆テーブルBBQ",
      specialty: "2色海鮮トムヤム鍋、鉄板チーズビーフ、エビの塩唐辛子焼き",
      address: "ホーチミン市4区ヴィンカイン通り 468",
      description: "熱々の2色海鮮鍋とジュージュー焼けるテーブルグリルを同時に楽しめる賑やかな人気店です。",
      script: "トゥヴー海鮮鍋＆グリルの前を通過中です。湯気立つピリ辛海鮮鍋と鉄板ビーフを囲んで、4区の夜を締めくくるのにぴったりです。",
    },
  },
  "Sushi Ko Vĩnh Khánh": {
    ko: {
      name: "스시 코 빈칸 이자카야",
      specialty: "신선 연어 사시미, 장어 롤, 날치알 해초 샐러드",
      address: "호찌민시 4군 빈칸 거리 122",
      description: "해산물 거리 입구에서 합리적인 가격에 신선한 사시미와 롤을 선보이는 캐주얼 일식당입니다.",
      script: "사이공 해산물 거리 한가운데 색다른 매력을 선사하는 스시 코입니다. 시원한 연어 사시미와 푸짐한 마키 롤을 부담 없이 즐겨보세요.",
    },
    zh: {
      name: "Sushi Ko 街头居酒屋",
      specialty: "鲜切三文鱼刺身、炙烧鳗鱼卷、蟹籽海藻沙拉",
      address: "胡志明市第四郡永庆街 122号",
      description: "永庆美食街入口处的亲民日式料理小馆，每日严选新鲜食材。",
      script: "在西贡螺类美食天堂之中，Sushi Ko 带来清爽的街头居酒屋体验，冰爽三文鱼刺身与寿司卷物超所值。",
    },
    ja: {
      name: "スシ・コー 屋台イザカヤ",
      specialty: "新鮮サーモン刺身、うなぎ巻き、とびこ海藻サラダ",
      address: "ホーチミン市4区ヴィンカイン通り 122",
      description: "ヴィンカイン通りの入口に位置する、新鮮な刺身や巻き寿司をローカル価格で楽しめるカジュアルな和食店です。",
      script: "貝料理の聖地の中に佇むスシ・コーでは、冷たいサーモンの刺身やボリューム満点の巻き寿司を手頃な価格で味わえます。",
    },
  },
  "Ốc Phát Vĩnh Khánh": {
    ko: {
      name: "옥 팟 전통 해산물",
      specialty: "파기름 대합구이, 매콤 버터 소라볶음, 파향 닭발찜",
      address: "호찌민시 4군 빈칸 거리 510",
      description: "직접 찧어 만든 진한 생강 레몬그라스 피시소스로 유명한 남부식 가족 운영 맛집입니다.",
      script: "옥 팟에 오신 것을 환영합니다. 직접 찧은 진한 생강 피시소스에 땅콩과 파기름을 올린 조개구이를 찍어 먹는 맛이 일품입니다.",
    },
    zh: {
      name: "阿发传统螺店 (Ốc Phát)",
      specialty: "葱油烤大蛤、香辣黄油炒香螺、葱蒸鸡爪",
      address: "胡志明市第四郡永庆街 510号",
      description: "地道南越风味家族老店，以手工捣制的浓郁姜茅鱼露蘸酱闻名。",
      script: "欢迎来到阿发螺店。店内秘制手工姜茅浓稠鱼露搭配花生葱油烤大蛤，香气浓郁令人难忘。",
    },
    ja: {
      name: "オック・ファット 伝統貝料理",
      specialty: "大アサリのネギ油焼き、バイ貝のスパイシーバター、鶏足のネギ蒸し",
      address: "ホーチミン市4区ヴィンカイン通り 510",
      description: "手搗きの濃厚な生姜レモングラス・ヌクマムだれが自慢の南部風老舗店です。",
      script: "オック・ファットへようこそ。香り高い特製生姜ヌクマムだれと、ピーナッツ香るネギ油焼きの貝料理が絶品です。",
    },
  },
};

export function ensurePoiFullyLocalized(poi: PoiLocalized, lang: SupportedLanguage): PoiLocalized {
  if (lang === "vi") return poi;
  // If backend already returned a translated name different from original_name, use backend data directly
  const hasDbTranslation = poi.name !== poi.original_name || poi.tts_script !== "";
  const fb = SEED_POI_FALLBACKS[poi.original_name]?.[lang];

  if (fb && poi.name === poi.original_name) {
    return {
      ...poi,
      name: fb.name,
      specialty: fb.specialty,
      address: fb.address,
      description: fb.description,
      tts_script: fb.script,
      category: localizeCategory(poi.category, lang),
      price_range: localizePriceRange(poi.price_range, lang),
    };
  }

  return {
    ...poi,
    name: hasDbTranslation ? poi.name : poi.original_name,
    category: localizeCategory(poi.category, lang),
    price_range: localizePriceRange(poi.price_range, lang),
  };
}

/**
 * Localizes Tour titles & descriptions cleanly across all 5 languages.
 */
export function localizeTour(
  tour: TourItem,
  lang: SupportedLanguage
): { title: string; description: string } {
  if (lang === "vi") {
    return { title: tour.title_vi, description: tour.description_vi };
  }
  if (lang === "en" && tour.title_en) {
    return { title: tour.title_en, description: tour.description_en || tour.description_vi };
  }

  // Clean localized titles for seeded Basic & VIP tours in KO / ZH / JA
  if (!tour.is_premium) {
    const map: Record<SupportedLanguage, { title: string; description: string }> = {
      vi: { title: tour.title_vi, description: tour.description_vi },
      en: { title: tour.title_en || tour.title_vi, description: tour.description_en || tour.description_vi },
      ko: {
        title: "빈칸 대표 해산물 핵심 산책 코스",
        description: "입문자를 위해 빈칸 거리의 상징적인 3대 해산물 명소를 잇는 90분 도보 코스입니다.",
      },
      zh: {
        title: "永庆街经典海鲜精华漫步路线",
        description: "90分钟轻松步行串联永庆美食街最具代表性的3家人气老店。",
      },
      ja: {
        title: "ヴィンカイン定番シーフード散策コース",
        description: "初めての方に最適な、ヴィンカイン通りを代表する名店3軒を巡る90分のウォーキングコースです。",
      },
    };
    return map[lang];
  }

  const vipMap: Record<SupportedLanguage, { title: string; description: string }> = {
    vi: { title: tour.title_vi, description: tour.description_vi },
    en: { title: tour.title_en || tour.title_vi, description: tour.description_en || tour.description_vi },
    ko: {
      title: "VIP 나이트 미식 풀코스: 빈칸 완전 정복",
      description: "일식 전채부터 대표 패류 요리, 솔티드에그 크랩, 숯불 문어구이, 심야 해물전골까지 이어지는 5단계 특별 코스입니다.",
    },
    zh: {
      title: "VIP 夜宴深度全线：尽享永庆美食之夜",
      description: "尊享5站式深度路线，完美串联居酒屋前菜、招牌香螺、咸蛋黄蟹、炭火章鱼与深夜海鲜火锅。",
    },
    ja: {
      title: "VIPナイト美食フルコース：ヴィンカイン完全制覇",
      description: "前菜から名物貝料理、塩卵クラブ、炭火焼きタコ、深夜の海鮮鍋まで5つの名店を巡る特別コースです。",
    },
  };
  return vipMap[lang];
}

const SEED_ZONE_TRANSLATIONS: Record<
  string,
  Partial<
    Record<
      SupportedLanguage,
      { name: string; province: string; description: string }
    >
  >
> = {
  "vinh-khanh-q4": {
    ko: {
      name: "빈칸 야시장 미식 거리 (4군)",
      province: "호찌민시",
      description: "사이공 최고의 활기를 자랑하는 야간 해산물 및 패류 전문 미식 거리입니다.",
    },
    zh: {
      name: "永庆夜市美食街 (第四郡)",
      province: "胡志明市",
      description: "西贡最具代表性的深夜街头海鲜与螺类美食走廊。",
    },
    ja: {
      name: "ヴィンカイン夜市グルメ通り (4区)",
      province: "ホーチミン市",
      description: "サイゴンで最も活気あふれる深夜のシーフード＆貝料理ストリート。",
    },
  },
  "ben-thanh-q1": {
    ko: {
      name: "벤탄 시장 & 응우옌후에 보행자 거리",
      province: "호찌민시",
      description: "1군 중심부의 역사적 건축 랜드마크와 야간 길거리 미식 구역입니다.",
    },
    zh: {
      name: "滨城市场与阮惠步行街",
      province: "胡志明市",
      description: "第一郡核心历史地标建筑与热闹非凡的夜市美食街区。",
    },
    ja: {
      name: "ベンタイン市場＆グエンフエ歩行者天国",
      province: "ホーチミン市",
      description: "1区中心部の歴史的ランドマークと活気あるナイト屋台エリア。",
    },
  },
  "pho-co-hoi-an": {
    ko: {
      name: "호이안 올드타운 & 내원교 유산 구역",
      province: "꽝남성",
      description: "호아이 강변을 따라 등불이 빛나는 유네스코 세계문화유산 고도시입니다.",
    },
    zh: {
      name: "会安古镇与来远桥世界遗产区",
      province: "广南省",
      description: "怀江畔灯笼璀璨的联合国教科文组织世界文化遗产古港。",
    },
    ja: {
      name: "ホイアン旧市街＆来遠橋（日本橋）",
      province: "クアンナム省",
      description: "ホアイ川沿いにランタンが灯るユネスコ世界遺産の古都。",
    },
  },
  "pho-co-ha-noi": {
    ko: {
      name: "하노이 구시가지 36거리 & 따히엔 사거리",
      province: "하노이",
      description: "호안끼엠 중심부에 자리한 천년 고도 탕롱의 미식과 고풍스러운 거리입니다.",
    },
    zh: {
      name: "河内三十六古街与谢现街口",
      province: "河内",
      description: "还剑湖核心地带传承千年的升龙美食与古街建筑文化。",
    },
    ja: {
      name: "ハノイ旧市街36通り＆ターヒエン通り",
      province: "ハノイ",
      description: "ホアンキエム中心部に息づく千年古都タンロンの美食と歴史建築。",
    },
  },
};

export function localizeZone(
  zone: ZoneItem | null | undefined,
  lang: SupportedLanguage
): {
  name: string;
  province: string;
  description: string;
  welcomeHeading: string;
} {
  if (!zone) {
    return {
      name: "",
      province: "VNGUIDE",
      description: "",
      welcomeHeading: UI_DICT[lang].welcomeTitle,
    };
  }

  let name = zone.name_vi;
  let province = zone.province;
  let description = zone.description_vi;

  if (lang === "en") {
    name = zone.name_en || zone.name_vi;
    description = zone.description_en || zone.description_vi;
  } else if (lang !== "vi") {
    const seeded = SEED_ZONE_TRANSLATIONS[zone.slug]?.[lang];
    if (seeded) {
      name = seeded.name;
      province = seeded.province;
      description = seeded.description;
    } else {
      name = zone.name_en || zone.name_vi;
      description = zone.description_en || zone.description_vi;
    }
  }

  const headingByLang: Record<SupportedLanguage, string> = {
    vi: `Chào mừng đến với ${name}`,
    en: `Welcome to ${name}`,
    ko: `${name}에 오신 것을 환영합니다`,
    zh: `欢迎来到 ${name}`,
    ja: `${name} へようこそ`,
  };

  return {
    name,
    province,
    description,
    welcomeHeading: headingByLang[lang],
  };
}
