// サイト全体の言語切り替え（日本語・English・한국어・中文）
// HTML 側：data-i18n="キー"（中身を置きかえ）、data-i18n-ph="キー"（placeholder）、data-i18n-aria="キー"（aria-label）
// JS 側：t('キー', { 変数 }) で今の言語の文を返す。言語が変わると window に 'langchange' イベントを出す
(() => {
'use strict';
const LANGS = ['ja', 'en', 'ko', 'zh'];
const LANG_NAMES = { ja: '日本語', en: 'English', ko: '한국어', zh: '中文' };
const K = (s) => s.replace('W A S D', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>');
// [日本語, English, 한국어, 中文]
const D = {
  // ===== 一覧ページ =====
  golfDesc: ['上から見たゴルフで1対1。AI（5段階）か、合言葉で友達と対戦。', 'One-on-one top-down golf. Play the AI (5 levels) or a friend with a password.', '위에서 보는 1대1 골프. AI(5단계) 또는 암호로 친구와 대전.', '俯视角一对一高尔夫。可与AI（5个等级）或用暗号与朋友对战。'],
  tag2d: ['2D', '2D', '2D', '2D'],
  tagVs: ['対戦', 'Versus', '대전', '对战'],
  loading: ['読み込み中…', 'Loading…', '불러오는 중…', '加载中…'],
  loadFail: ['読み込めませんでした。ネットの接続を確かめてください', 'Could not load. Check your connection', '불러오지 못했습니다. 인터넷 연결을 확인하세요', '加载失败，请检查网络连接'],
  loadRetry: ['もう一度', 'Try again', '다시 시도', '重试'],
  backList: ['一覧へ戻る', 'Back to games', '목록으로', '返回列表'],
  siteSub: ['ブラウザで遊べる自作ゲーム置き場', 'Homemade games you can play in your browser', '브라우저에서 즐기는 자작 게임 모음', '可在浏览器中游玩的自制游戏合集'],
  cardDesc: ['古いビルの暗い廊下。後ろから、おじさんが追いかけてくる。どこまで逃げきれるか。',
    'A dark hallway in an old building. An old man is chasing you. How long can you last?',
    '낡은 빌딩의 어두운 복도. 뒤에서 아저씨가 쫓아온다. 얼마나 버틸 수 있을까?',
    '旧大楼里昏暗的走廊。大叔从身后追来。你能逃多久？'],
  tag3d: ['一人称3D', 'First-person 3D', '1인칭 3D', '第一人称3D'],
  tagHorror: ['ホラー', 'Horror', '호러', '恐怖'],
  tagMobile: ['スマホ対応', 'Mobile-friendly', '모바일 지원', '支持手机'],
  adSlot: ['<b>広告スペース</b>ここに広告が入ります（今は見本の枠です）', '<b>Ad space</b>An ad will go here (placeholder for now)',
    '<b>광고 공간</b>여기에 광고가 들어갑니다 (지금은 샘플입니다)', '<b>广告位</b>这里将显示广告（目前为示例）'],
  adVideo: ['<b>広告（見本）</b>ここに動画などの広告が流れます', '<b>Ad (sample)</b>A video ad will play here',
    '<b>광고 (샘플)</b>여기에 동영상 광고가 재생됩니다', '<b>广告（示例）</b>这里将播放视频广告'],
  rankSec: ['「Hide and Chase」生存時間ランキング', '“Hide and Chase” survival ranking', '「Hide and Chase」 생존 시간 랭킹', '「Hide and Chase」生存时间排行榜'],
  top10: ['トップ10', 'Top 10', 'TOP 10', '前10名'],
  sensLabel: ['視点の感度', 'Look sensitivity', '시점 감도', '视角灵敏度'],
  iosTip: ['📱 iPhone は、Safari の「共有」→「ホーム画面に追加」から開くと、上のアドレスバーなしの全画面で遊べます',
    '📱 On iPhone, tap Share → “Add to Home Screen” in Safari and open it from there to play full screen without the address bar',
    '📱 iPhone은 Safari의 「공유」→「홈 화면에 추가」로 열면 주소창 없이 전체 화면으로 즐길 수 있습니다',
    '📱 iPhone 请在 Safari 中点「分享」→「添加到主屏幕」，从主屏幕打开即可无地址栏全屏游玩'],
  langLabel: ['言語', 'Language', '언어', '语言'],

  // ===== プレイ中の画面 =====
  hudAlive: ['生存', 'Time', '생존', '生存'],
  sec: ['秒', 's', '초', '秒'],
  hudOji: ['おじさん', 'Old men', '아저씨', '大叔'],
  hudPpl: ['人', '', '명', '人'],
  notice: ['おじさんが増えた…', 'Another old man appeared…', '아저씨가 늘어났다…', '大叔变多了…'],
  warnNear: ['おじさんが近い', "He's close", '아저씨가 가깝다', '大叔很近'],
  warnSeen: ['見つかった！', 'He saw you!', '들켰다!', '被发现了！'],
  warnHidden: ['すぐそこにいる…', "He's right outside…", '바로 앞에 있다…', '就在外面…'],
  dash: ['ダッシュ', 'Dash', '대시', '冲刺'],
  dashOn: ['ダッシュ中', 'Dashing', '대시 중', '冲刺中'],
  hide: ['隠れる', 'Hide', '숨기', '躲藏'],
  out: ['出る', 'Exit', '나가기', '出来'],
  smoke: ['煙幕', 'Smoke', '연막', '烟雾'],
  trap: ['罠', 'Trap', '덫', '陷阱'],
  pause: ['一時停止', 'Pause', '일시정지', '暂停'],
  lookHint: ['画面をなぞって<br>向きを変える', 'Swipe the screen<br>to look around', '화면을 밀어서<br>방향 바꾸기', '滑动屏幕<br>改变方向'],
  promptOut: ['ドアから出る（隠れている間は時間が止まる）', 'Leave the door (time stops while hiding)', '문에서 나가기 (숨어 있는 동안 시간이 멈춘다)', '离开门（躲藏期间时间停止）'],
  promptIn: ['ドアに隠れる', 'Hide behind the door', '문에 숨기', '躲进门里'],
  winYes: ['（小窓あり）', ' (with window)', ' (작은 창 있음)', '（有小窗）'],
  winNo: ['（小窓なし）', ' (no window)', ' (작은 창 없음)', '（无小窗）'],

  // ===== タイトル画面 =====
  story1: ['古いビルの廊下で、おじさんから<b>できるだけ長く逃げる</b>', 'Escape from the old man <b>for as long as you can</b> in the halls of an old building',
    '낡은 빌딩 복도에서 아저씨로부터 <b>최대한 오래 도망치기</b>', '在旧大楼的走廊里，<b>尽可能久地</b>躲避大叔'],
  story2: ['おじさんは<b>30秒ごとに1人</b>増える。5人目・10人目…は<b>ハイスペ</b>', '<b>One more</b> old man appears <b>every 30 seconds</b>. Every 5th one is <b>high-spec</b>', '아저씨는 <b>30초마다 1명</b>씩 늘어난다. 5번째·10번째…는 <b>하이스펙</b>', '大叔<b>每30秒增加1人</b>，第5、第10…个是<b>高配</b>'],
  story3: ['ドアの中に<b>隠れられる</b>。でも、隠れるところを見られたら…', 'You can <b>hide</b> behind doors. But if he sees you hide…',
    '문 안에 <b>숨을 수 있다</b>. 하지만 숨는 걸 들키면…', '可以<b>躲进门里</b>。但如果被看到躲进去…'],
  story4: ['各棟の<b>エレベーターのまわり</b>はぐるぐる回って逃げられる', 'Run in circles around <b>the elevators</b> to shake him off',
    '각 동의 <b>엘리베이터 주변</b>은 빙글빙글 돌며 도망칠 수 있다', '各栋的<b>电梯周围</b>可以绕圈逃跑'],
  nameLabel: ['なまえ', 'Name', '이름', '名字'],
  namePh: ['ランキングに出る名前', 'Name shown in the ranking', '랭킹에 표시될 이름', '显示在排行榜上的名字'],
  myTag: ['あなたの番号', 'Your ID', '내 번호', '你的编号'],
  myTagNote: ['名前のうしろに付いて、同じ名前の人と区別されます', 'Added after your name to tell apart players with the same name',
    '이름 뒤에 붙어서 같은 이름의 사람과 구별됩니다', '附在名字后面，用来区分同名的人'],
  start: ['スタート', 'Start', '시작', '开始'],
  ctrlH: ['操作', 'Controls', '조작', '操作'],
  thPC: ['パソコン', 'PC', 'PC', '电脑'],
  thSP: ['スマホ', 'Phone', '스마트폰', '手机'],
  cMove: ['移動', 'Move', '이동', '移动'],
  cMovePC: [K('W A S D / 矢印'), K('W A S D / Arrows'), K('W A S D / 방향키'), K('W A S D / 方向键')],
  cMoveSP: ['左のスティック', 'Left stick', '왼쪽 스틱', '左摇杆'],
  cLook: ['向き', 'Look', '시점', '视角'],
  cLookPC: ['マウス', 'Mouse', '마우스', '鼠标'],
  cLookSP: ['画面をなぞる', 'Swipe the screen', '화면 밀기', '滑动屏幕'],
  cDash: ['ダッシュ', 'Dash', '대시', '冲刺'],
  cDashPC: ['<kbd>Shift</kbd>（押している間）', '<kbd>Shift</kbd> (hold)', '<kbd>Shift</kbd> (누르는 동안)', '<kbd>Shift</kbd>（按住）'],
  cDashSP: ['「ダッシュ」で ON／OFF', '“Dash” toggles ON/OFF', '「대시」로 ON/OFF', '「冲刺」切换开/关'],
  cHide: ['隠れる／出る', 'Hide / exit', '숨기 / 나가기', '躲藏/出来'],
  cHidePC: ['<kbd>E</kbd>（ドアの前）', '<kbd>E</kbd> (at a door)', '<kbd>E</kbd> (문 앞에서)', '<kbd>E</kbd>（在门前）'],
  cHideSP: ['「隠れる」', '“Hide”', '「숨기」', '「躲藏」'],
  cSmoke: ['煙幕を使う', 'Use smoke', '연막 사용', '使用烟雾'],
  cSmokeSP: ['「煙幕」', '“Smoke”', '「연막」', '「烟雾」'],
  cTrap: ['罠を置く', 'Place a trap', '덫 설치', '放置陷阱'],
  cTrapSP: ['「罠」', '“Trap”', '「덫」', '「陷阱」'],
  gearH: ['強化ギア', 'Power-ups', '강화 아이템', '强化道具'],
  gearSub: ['光る玉に近づくと拾う', 'Walk up to a glowing orb to pick it up', '빛나는 구슬에 다가가면 줍는다', '靠近发光的球即可拾取'],
  gSpeedN: ['速さ', 'Speed', '속도', '速度'],
  hsSpawn: ['ハイスペおじさんが増えた…！', 'A high-spec old man appeared…!', '하이스펙 아저씨가 늘어났다…!', '高配大叔变多了…！'],
  allHs: ['おじさん全員がハイスペになった…！', 'Every old man is now high-spec…!', '아저씨 전원이 하이스펙이 되었다…!', '所有大叔都变成高配了…！'],
  cMap: ['マップを大きく', 'Enlarge map', '지도 확대', '放大地图'],
  cMapPC: ['M を長押し', 'Hold M', 'M 길게 누르기', '长按 M'],
  cMapSP: ['マップを長押し', 'Long-press the map', '지도 길게 누르기', '长按地图'],
  gSpeedD: ['速さ +5%（5つまで重なる）', 'Speed +5% (stacks up to 5)', '속도 +5% (5개까지 중첩)', '速度 +5%（最多叠加5个）'],
  gSmokeN: ['煙幕', 'Smoke', '연막', '烟雾'],
  gSmokeD: ['8秒間、見つからない・足音も消える', '8 seconds unseen, footsteps silenced', '8초 동안 들키지 않고 발소리도 사라진다', '8秒内不会被发现，脚步声也会消失'],
  gTrapN: ['トラップ', 'Trap', '덫', '陷阱'],
  gTrapD: ['床に置く。円に入ったおじさんが10秒しびれる', 'Place it on the floor. An old man who enters the circle is stunned for 10 s',
    '바닥에 설치. 원 안에 들어온 아저씨가 10초 동안 마비된다', '放在地上。进入圆圈的大叔会麻痹10秒'],
  gStunN: ['スタンガン', 'Stun gun', '전기충격기', '电击枪'],
  gStunD: ['つかまっても1回だけ自動で反撃（おじさん5秒しびれる）', 'If caught, you fight back once automatically (he is stunned for 5 s)',
    '잡혀도 한 번 자동으로 반격 (아저씨 5초 마비)', '被抓住时自动反击一次（大叔麻痹5秒）'],
  gKeyN: ['ドアの鍵', 'Door key', '문 열쇠', '门钥匙'],
  gKeyD: ['隠れたドアを開けられない（自動・2個まで落ちる）', "He can't open the door you hide behind (automatic, up to 2 drop)",
    '숨은 문을 열 수 없게 한다 (자동, 2개까지 떨어짐)', '躲藏的门无法被打开（自动，最多掉落2把）'],
  cRadio: ['通信機を使う', 'Use radio', '통신기 사용', '使用通信机'],
  cRadioSP: ['「通信機」（ドアの中）', '“Radio” (inside a door)', '「통신기」(문 안에서)', '「通信机」（门内）'],
  gRadioN: ['通信機', 'Radio', '통신기', '通信机'],
  gRadioD: ['外と通信するための機械…らしい。ドアの中でしか使えない', 'A device for contacting the outside… apparently. Only works inside a door',
    '바깥과 통신하는 기계…라고 한다. 문 안에서만 쓸 수 있다', '据说是和外面通信的机器……只能在门里使用'],
  legend: ['右上のマップ：<span style="color:#ff8fb8">●あなた</span>　<span style="color:#ff5a5a">●おじさん</span>　<span style="color:#7fc4ff">■小窓つきドア</span>　🔊 音が出ます',
    'Map (top right): <span style="color:#ff8fb8">●You</span>　<span style="color:#ff5a5a">●Old man</span>　<span style="color:#7fc4ff">■Door with window</span>　🔊 Sound on',
    '오른쪽 위 지도: <span style="color:#ff8fb8">●나</span>　<span style="color:#ff5a5a">●아저씨</span>　<span style="color:#7fc4ff">■작은 창이 있는 문</span>　🔊 소리가 납니다',
    '右上地图：<span style="color:#ff8fb8">●你</span>　<span style="color:#ff5a5a">●大叔</span>　<span style="color:#7fc4ff">■带小窗的门</span>　🔊 有声音'],
  rankH: ['ランキング', 'Ranking', '랭킹', '排行榜'],
  backHome: ['← ゲーム一覧へ', '← Back to games', '← 게임 목록으로', '← 返回游戏列表'],

  // ===== 一時停止・説明 =====
  pauseH: ['一時停止', 'Paused', '일시정지', '暂停'],
  pauseP: ['おじさんも、そこで待っている。', "He's waiting there too.", '아저씨도 거기서 기다리고 있다.', '大叔也在那里等着。'],
  resume: ['つづける', 'Resume', '계속하기', '继续'],
  helpBtn: ['操作方法・ギアの説明', 'Controls & power-ups', '조작 방법·아이템 설명', '操作方法·道具说明'],
  quit: ['やめる', 'Quit', '그만두기', '退出'],
  helpH: ['説明', 'How to play', '설명', '说明'],
  back: ['← もどる', '← Back', '← 돌아가기', '← 返回'],

  // ===== ゲームオーバー・広告 =====
  caught: ['つかまった', 'Caught', '잡혔다', '被抓住了'],
  seenHide: ['見られていた…', 'He saw you hide…', '들켰다…', '被看到了…'],
  overTime: ['逃げた時間：<b>{t}</b> 秒', 'Time survived: <b>{t}</b> s', '도망친 시간: <b>{t}</b>초', '逃跑时间：<b>{t}</b> 秒'],
  newBest: ['　自己ベスト更新！', '　New personal best!', '　개인 최고 기록 갱신!', '　刷新个人最佳！'],
  myBest: ['あなたの最高：{t} 秒', 'Your best: {t} s', '나의 최고 기록: {t}초', '你的最佳：{t} 秒'],
  withCont: ['（コンティニュー込み）', '(including continue)', '(이어하기 포함)', '（含续关）'],
  cont: ['▶ 広告を見てコンティニュー', '▶ Watch an ad to continue', '▶ 광고 보고 이어하기', '▶ 看广告续关'],
  contUsed: ['コンティニューは1回まで', 'Only one continue per run', '이어하기는 1번까지', '续关仅限1次'],
  retry: ['はじめから', 'Play again', '처음부터', '重新开始'],
  adLeft: ['あと {n} 秒', '{n} s left', '{n}초 남음', '还剩 {n} 秒'],
  adThanks: ['見てくれてありがとう！', 'Thanks for watching!', '봐 주셔서 감사합니다!', '感谢观看！'],
  adClose: ['コンティニューする', 'Continue', '이어하기', '续关'],

  // ===== ランキング =====
  noname: ['ななし', 'Nameless', '무명', '无名'],
  rankEmpty: ['まだ記録がありません', 'No records yet', '아직 기록이 없습니다', '还没有记录'],
  rankAll: ['みんなの記録', "Everyone's records", '모두의 기록', '大家的记录'],
  rankLocal: ['この端末の記録', 'Records on this device', '이 기기의 기록', '本设备的记录'],
  rankFail: ['ランキングに登録できませんでした（このページへの書き込み権限がない可能性があります）', "Couldn't submit to the ranking (you may not have write access to this page)",
    '랭킹에 등록하지 못했습니다 (이 페이지에 쓰기 권한이 없을 수 있습니다)', '无法登记到排行榜（可能没有此页面的写入权限）'],

  // ===== 強化ギア（ゲーム中） =====
  item_speed: ['移動速度UP', 'Speed Up', '이동 속도 UP', '移动速度UP'],
  item_smoke: ['煙幕', 'Smoke', '연막', '烟雾'],
  item_trap: ['トラップ', 'Trap', '덫', '陷阱'],
  item_stun: ['スタンガン', 'Stun Gun', '전기충격기', '电击枪'],
  item_key: ['ドアの鍵', 'Door Key', '문 열쇠', '门钥匙'],
  lbl_speed: ['速', 'SPD', '속', '速'],
  lbl_smoke: ['煙', 'SMK', '연', '烟'],
  lbl_trap: ['罠', 'TRP', '덫', '阱'],
  lbl_stun: ['雷', 'ZAP', '전', '电'],
  lbl_key: ['鍵', 'KEY', '열', '钥'],
  item_radio: ['通信機', 'Radio', '통신기', '通信机'],
  lbl_radio: ['信', 'RAD', '통', '信'],
  invRadio: ['通信機', 'Radio', '통신기', '通信机'],
  radioDrop: ['どこかに通信機が落ちた…', 'A radio dropped somewhere…', '어딘가에 통신기가 떨어졌다…', '某处掉落了通信机…'],
  radioUsed: ['ザザッ…通信がつながった。何かが来る…', 'Kshh… connected. Something is coming…', '치직… 연결됐다. 무언가가 온다…', '滋滋……接通了。有什么东西要来了……'],
  hsNotice: ['ハイスペおじさんが現れた！ 2分間しのげ', 'A high-spec old man appeared! Survive 2 minutes', '하이스펙 아저씨가 나타났다! 2분간 버텨라', '高配大叔出现了！坚持2分钟'],
  hsSurvived: ['2分間しのいだ！ {items} を手に入れた', 'You survived 2 minutes! Got: {items}', '2분간 버텼다! {items} 획득', '坚持了2分钟！获得了{items}'],
  hsLeft: ['ハイスペ {t}', 'High-spec {t}', '하이스펙 {t}', '高配 {t}'],
  speedUp: ['移動速度UP（+{p}%）', 'Speed up (+{p}%)', '이동 속도 UP (+{p}%)', '移动速度UP（+{p}%）'],
  picked: ['{name}を拾った', 'Got: {name}', '{name} 획득!', '捡到了{name}'],
  trapHit: ['おじさんがトラップにかかった！', 'The old man stepped in a trap!', '아저씨가 덫에 걸렸다!', '大叔中了陷阱！'],
  smokeOn: ['煙幕！ {s}秒間、見つからない', 'Smoke! Unseen for {s} s', '연막! {s}초 동안 들키지 않는다', '烟雾！{s}秒内不会被发现'],
  trapSet: ['トラップを置いた', 'Trap placed', '덫을 설치했다', '放置了陷阱'],
  keyUsed: ['鍵をかけた！ おじさんはあきらめた', 'Door locked! He gave up', '문을 잠갔다! 아저씨가 포기했다', '锁上门了！大叔放弃了'],
  stunUsed: ['スタンガンで反撃！', 'Stun gun counterattack!', '전기충격기로 반격!', '用电击枪反击！'],
  invSpeed: ['速さ+{p}%', 'Speed +{p}%', '속도+{p}%', '速度+{p}%'],
  invStun: ['スタンガン', 'Stun gun', '전기충격기', '电击枪'],
  invKey: ['鍵', 'Key', '열쇠', '钥匙'],
  invTrap: ['トラップ', 'Trap', '덫', '陷阱'],
  smokeLeft: ['煙幕 {s}秒', 'Smoke {s}s', '연막 {s}초', '烟雾 {s}秒'],

  // ===== 場所の名前・吹き出し =====
  wing0: ['緑の棟', 'Green Wing', '초록 동', '绿楼'],
  wing1: ['青の棟', 'Blue Wing', '파랑 동', '蓝楼'],
  wing2: ['赤の棟', 'Red Wing', '빨강 동', '红楼'],
  wing3: ['黄の棟', 'Yellow Wing', '노랑 동', '黄楼'],
  hall: ['中央ホール', 'Central Hall', '중앙 홀', '中央大厅'],
  elevFront: ['{wing}・エレベーター前', '{wing} · Elevator', '{wing}·엘리베이터 앞', '{wing}·电梯前'],
  sideElev: ['{dir}の渡りエレベーター', '{dir} Elevator Link', '{dir}쪽 연결 엘리베이터', '{dir}侧连接电梯'],
  dirN: ['北', 'North', '북', '北'],
  dirS: ['南', 'South', '남', '南'],
  dirW: ['西', 'West', '서', '西'],
  dirE: ['東', 'East', '동', '东'],
  wait: ['まってぇ…', 'Waaait…', '기다려…', '等等我…'],
  stunned: ['しびれ中…', 'Stunned…', '마비 중…', '麻痹中…'],
  mapOji: ['お', '!', '아', '叔'],
  // ===== マップの解禁・足音マーク（12/9） =====
  mapOpen: ['マップが見えるようになった…', 'The map is now visible…', '지도가 보이게 되었다…', '地图可以看到了…'],
  mapLockLbl: ['マップ', 'Map', '지도', '地图'],
  fragLbl: ['かけら', 'Pieces', '조각', '碎片'],
  fragDrop: ['マップのかけらが8個、どこかに落ちた…', '8 map pieces fell somewhere…', '지도 조각 8개가 어딘가에 떨어졌다…', '8块地图碎片掉在了某处…'],
  fragGot: ['マップのかけら {n}/{m}', 'Map piece {n}/{m}', '지도 조각 {n}/{m}', '地图碎片 {n}/{m}'],
  stepMarkLabel: ['足音マーク', 'Footstep marks', '발소리 표시', '脚步声标记'],
  stepMarkNote: ['音を消していても、足音のした方向が画面に出ます', 'Shows where footsteps come from, even with the sound off', '소리를 꺼도 발소리가 난 방향이 화면에 표시됩니다', '即使关掉声音，也会在画面上显示脚步声的方向'],
  earTip: ['🎧 イヤホン推奨：おじさんの足音が、どっちから来るか聞こえます', '🎧 Earphones recommended: you can hear which way the footsteps are coming from', '🎧 이어폰 권장: 아저씨 발소리가 어느 쪽에서 오는지 들립니다', '🎧 建议戴耳机：能听出大叔的脚步声从哪个方向来'],
  mapLockNote: ['マップは最初は見えません。おじさんが25人（通信機のおじさんも数える）になると、マップのかけらが8個どこかに落ちてきます。1個拾うごとに、マップの1/8が見えるようになります。足音マーク：<span style="color:#f2f2f2">白＝歩く足音（コツコツ）</span>　<span style="color:#ff5a5a">赤＝走る足音（ドン）</span>　<span style="color:#c77dff">紫＝ハイスペ</span>。マップが見えると、足音は小さくなります',
    'The map is hidden at first. When there are 25 old men (the one you call with the radio counts too), 8 map pieces fall somewhere. Each piece you pick up reveals 1/8 of the map. Footstep marks: <span style="color:#f2f2f2">white = walking (tap-tap)</span>　<span style="color:#ff5a5a">red = running (thud)</span>　<span style="color:#c77dff">purple = high-spec</span>. Once the map appears, footsteps get quieter',
    '지도는 처음에는 보이지 않습니다. 아저씨가 25명(통신기로 부른 아저씨도 포함)이 되면 지도 조각 8개가 어딘가에 떨어집니다. 하나 주울 때마다 지도의 1/8이 보입니다. 발소리 표시: <span style="color:#f2f2f2">흰색 = 걷는 소리(또각또각)</span>　<span style="color:#ff5a5a">빨강 = 뛰는 소리(쿵)</span>　<span style="color:#c77dff">보라 = 하이스펙</span>. 지도가 보이면 발소리가 작아집니다',
    '地图一开始是看不到的。大叔达到25人（用通信机叫来的大叔也算）时，8块地图碎片会掉在某处。每捡到1块，就能看到地图的1/8。脚步声标记：<span style="color:#f2f2f2">白色＝走路（嗒嗒）</span>　<span style="color:#ff5a5a">红色＝奔跑（咚）</span>　<span style="color:#c77dff">紫色＝高配大叔</span>。地图显示后，脚步声会变小'],
};

let lang = 'ja';
try { const s = localStorage.getItem('site.lang'); if (LANGS.includes(s)) lang = s; } catch (e) {}

function t(key, vars) {
  const row = D[key];
  let s = row ? (row[LANGS.indexOf(lang)] ?? row[0]) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}
function apply(root = document) {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  root.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('select.langSel').forEach(el => { el.value = lang; });
}
function setLang(l) {
  if (!LANGS.includes(l) || l === lang) { apply(); return; }
  lang = l;
  try { localStorage.setItem('site.lang', l); } catch (e) {}
  apply();
  dispatchEvent(new Event('langchange'));
}
// 言語の選択ボックスを作る（.langSel をページ内に置くと中身が入る）
function initSelects() {
  document.querySelectorAll('select.langSel').forEach(sel => {
    if (!sel.options.length) for (const l of LANGS) sel.add(new Option(LANG_NAMES[l], l));
    sel.value = lang;
    sel.addEventListener('change', () => setLang(sel.value));
  });
}
window.I18N = { t, setLang, apply, get lang() { return lang; } };
window.t = t;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { initSelects(); apply(); });
else { initSelects(); apply(); }
})();
