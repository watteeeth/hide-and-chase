// Golf Duel（仮）：上から見た 2D ゴルフの対戦（12/9 夜、横から見た版から作り替え）
// モード：vs AI（5段階、相手1〜3人）／合言葉のルーム対戦（2〜4人。PeerJS の P2P。サーバーいらず）／この端末で2〜4人
// 物理・コース・AI は core.js（window.GolfCore）
(() => {
'use strict';
const GC = window.GolfCore;
const PEER_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const ROOM_PREFIX = 'webgame-golf9-'; // 通信の形が違う版とつながらないように変える（golf1＝横から見た版、golf2＝2人だけの版、golf3＝コースが短い版、golf4＝曲がりがゆるい版、golf5＝グリーンが平らな版、golf6＝曲げ打ちと木の当たりがない版、golf7＝木が高い版、golf8＝フェアウェイがせまい版）
const MAX_PLAYERS = 4;

// ===== 言葉（[日本語, English, 한국어, 中文]） =====
const LANGS = ['ja', 'en', 'ko', 'zh'];
const D = {
  back: ['← 一覧へ', '← Games', '← 목록', '← 列表'],
  sub: ['上から見たゴルフの対戦（2〜4人）。いちばん少ない打数の人が勝ち', 'Top-down golf for 2 to 4 players. Fewest strokes wins', '위에서 보는 골프 대전(2~4인). 가장 적은 타수가 승리', '俯视角高尔夫对战（2～4人），杆数最少者获胜'],
  count: ['人数', 'Players', '인원', '人数'],
  countNote: ['vs AI と、この端末で遊ぶときの人数です（合言葉の対戦は、集まった人数で始まります）', 'Used for vs AI and same-device play (password rooms start with whoever has joined)', 'AI 대전과 이 기기로 플레이할 때의 인원입니다(암호 대전은 모인 인원으로 시작)', '用于AI对战和本机对战（暗号对战按到场人数开始）'],
  carry: ['キャリー 約{d}m', 'Carry ~{d}m', '캐리 약 {d}m', '飞行约 {d}m'],
  rollTo: ['転がり 約{d}m', 'Roll ~{d}m', '굴러감 약 {d}m', '滚动约 {d}m'],
  name: ['なまえ', 'Name', '이름', '名字'],
  holes: ['ホール数', 'Holes', '홀 수', '洞数'],
  vsAI: ['vs AI', 'vs AI', 'vs AI', 'vs AI'],
  aiNote: ['★ は勝ったことのあるレベル', '★ = levels you have beaten', '★ = 이긴 적 있는 레벨', '★ = 已战胜过的等级'],
  lv1: ['ビギナー', 'Beginner', '초보', '新手'], lv2: ['アマチュア', 'Amateur', '아마추어', '业余'], lv3: ['上級者', 'Skilled', '상급자', '高手'], lv4: ['セミプロ', 'Semi-pro', '세미프로', '准职业'], lv5: ['プロ', 'Pro', '프로', '职业'],
  room: ['合言葉で対戦', 'Play with a password', '암호로 대전', '用暗号对战'],
  roomNote: ['友達と同じ合言葉を入れると、4人までつながります（先に入った人がホスト。ホスト側のホール数で遊びます。2人から始められます）。ほかの人と重ならない合言葉にしてください', 'Enter the same password as your friends to connect, up to 4 players (whoever joins first is the host, and the host\'s hole count is used; 2 is enough to start). Pick a password nobody else would use', '친구와 같은 암호를 입력하면 최대 4명까지 연결됩니다(먼저 들어온 사람이 호스트, 호스트의 홀 수로 플레이. 2명부터 시작 가능). 다른 사람과 겹치지 않는 암호를 쓰세요', '和朋友输入相同的暗号即可连接，最多4人（先进入的一方为房主，按房主的洞数进行，2人即可开始）。请使用不会与他人重复的暗号'],
  pass: ['合言葉', 'Password', '암호', '暗号'],
  enter: ['部屋に入る', 'Enter room', '방 입장', '进入房间'],
  local: ['この端末でみんなで', 'Same device', '이 기기로 함께', '本机多人'],
  localNote: ['1台を交代で使って遊びます', 'Take turns on one device', '한 기기를 번갈아 사용', '轮流使用一台设备'],
  hit: ['打つ', 'Hit', '치기', '击球'],
  start: ['スタート', 'Start', '시작', '开始'],
  howTo: ['遊び方', 'How to play', '플레이 방법', '玩法'],
  how1: ['<b>ボールのあたり</b>を押して、打ちたい方向と<b>反対</b>に引っぱってねらいます（パチンコと同じ）。引く長さが強さ。離してもまだ打たないので、曲げやクラブを直したり、引っぱり直したりして、<b>「打つ」</b>を押します。丸い印が落ちる場所の目安（風は入っていません）', 'Press <b>near the ball</b>, pull <b>away</b> from where you want to hit, like a slingshot, to aim. Longer pull = more power. Letting go does not hit yet: adjust the curve or club, or pull again, then press <b>Hit</b>. The ring shows roughly where it lands (wind not included)', '<b>공 근처</b>를 누르고 치고 싶은 방향의 <b>반대</b>로 당겨서 겨냥합니다(새총처럼). 길게 당길수록 강하게. 손을 떼도 아직 치지 않으니 휘기나 클럽을 바꾸거나 다시 당긴 뒤 <b>치기</b>를 누르세요', '按住<b>球附近</b>，向想打方向的<b>反方向</b>拉来瞄准（像弹弓一样）。拉得越长力量越大。松手后还不会击球，可以调整弧线、球杆或重新拉，然后按<b>击球</b>'],
  how2: ['クラブ：ウッド＝遠くへ　アイアン＝ねらって　パター＝転がす（グリーンで）。キー 1・2・3 でも切り替え', 'Clubs: Wood = long, Iron = accurate, Putter = roll (on the green). Keys 1, 2, 3 also switch', '클럽: 우드 = 멀리, 아이언 = 정확하게, 퍼터 = 굴리기(그린에서). 1·2·3 키로도 변경', '球杆：木杆＝远距离，铁杆＝精准，推杆＝滚动（在果岭上）。也可按 1、2、3 切换'],
  how3: ['風に流されます。池・OB は1打罰で打った場所から。バンカーとラフからは飛びにくい', 'Wind pushes the ball. Water or out of bounds = 1 penalty stroke, replay from the same spot. Sand and rough cut your distance', '바람에 밀립니다. 연못·OB는 1벌타 후 친 자리에서. 벙커·러프에서는 덜 날아갑니다', '球会被风吹偏。落水或出界罚1杆，从原处重打。沙坑和长草区打不远'],
  how5: ['グリーンには傾きがあります。ボールは<b>「高」から「低」の方へ</b>曲がり、線の間がせまく、色が赤いほど急です。丸い印は平らなときの目安なので、曲がる分だけずらして打ちます。カップまで160mより近いと「傾きを見る」で、坂の向きと勾配を詳しく見られます', 'Greens are sloped. The ball breaks <b>from High toward Low</b>; closer lines and redder colour mean steeper. The ring assumes a flat green, so aim off to allow for the break. Within 160 m of the cup, tap View slope for a detailed map', '그린에는 경사가 있습니다. 공은 <b>"높음"에서 "낮음" 쪽으로</b> 휘고, 선이 촘촘하고 붉을수록 가파릅니다. 둥근 표시는 평평할 때 기준이니 휘는 만큼 빗겨 치세요. 컵까지 160m 안쪽이면 "경사 보기"로 자세히 볼 수 있습니다', '果岭有坡度。球会<b>从“高”向“低”</b>弯，线越密、颜色越红，坡越陡。圆形标记按平地计算，请按弯曲量偏移瞄准。距球洞160米以内可点击“查看坡度”查看详情'],
  slopeNote: ['「低」の方へ曲がる・線がせまいほど急', 'Breaks toward Low; closer lines = steeper', '"낮음" 쪽으로 휨·선이 촘촘할수록 급함', '球向“低”的方向弯·线越密越陡'],
  toBall: ['ボールへ戻る', 'Back to ball', '공으로 돌아가기', '回到球'],
  pullTip: ['ねらうときはボールから引っぱる', 'To aim, pull from the ball', '조준은 공에서 당기기', '瞄准时从球开始拉'],
  how8: ['ボールから離れた所をなぞると、画面が動いてコースの先を見られます。右の＋と−（2本指で広げる・つまむでも）で拡大・縮小。「ボールへ戻る」で元の場所と大きさに戻ります（PC はマウスのホイールと + − キーでも）', 'Drag away from the ball to scroll around the course. Use + and − on the right (or pinch) to zoom. Tap Back to ball to return to the normal view (on PC: mouse wheel, + and − keys)', '공에서 떨어진 곳을 끌면 화면이 움직여 코스 앞쪽을 볼 수 있습니다. 오른쪽 +와 −(또는 두 손가락)로 확대·축소. "공으로 돌아가기"로 원래 화면으로 돌아옵니다(PC는 마우스 휠과 + − 키도 가능)', '在远离球的地方拖动可滚动画面查看球场。用右侧的＋和−（或双指）缩放。点“回到球”恢复原来的画面（电脑也可用鼠标滚轮和 + − 键）'],
  zoomIn: ['拡大', 'Zoom in', '확대', '放大'], zoomOut: ['縮小', 'Zoom out', '축소', '缩小'],
  slopeBtn: ['傾きを見る', 'View slope', '경사 보기', '查看坡度'],
  slopeTitle: ['グリーンの傾き', 'Green slope', '그린 경사', '果岭坡度'],
  slopeHelp: ['線は高さ10cmごと。間がせまく、色が赤いほど急です。ボールは「高」から「低」の方へ流れます。勾配 3% は 1m で 3cm の坂です', 'Each line is 10 cm of height. Closer lines and redder colour mean steeper. The ball drifts from High to Low. A 3% grade drops 3 cm per metre', '선은 높이 10cm마다. 촘촘하고 붉을수록 급합니다. 공은 "높음"에서 "낮음" 쪽으로 흐릅니다. 3%는 1m에 3cm입니다', '每条线代表 10 厘米高度。线越密、颜色越红越陡。球会从“高”流向“低”。3% 即每米 3 厘米'],
  slopeHi: ['高', 'High', '높음', '高'], slopeLo: ['低', 'Low', '낮음', '低'], gentle: ['ゆるい', 'Gentle', '완만', '平缓'], steepW: ['急', 'Steep', '급함', '陡'],
  slopeTap: ['図を押すと、その場所の勾配が出ます', 'Tap the map to read the grade there', '그림을 누르면 그곳의 기울기가 나옵니다', '点击图中位置可查看该处坡度'],
  slopeHere: ['押した場所：勾配 {p}%（1mで約{c}cm）', 'Tapped spot: {p}% (about {c} cm per metre)', '누른 곳: 기울기 {p}% (1m에 약 {c}cm)', '所点位置：坡度 {p}%（每米约 {c} 厘米）'],
  slopeUp: ['上り {c}cm', '{c} cm uphill', '오르막 {c}cm', '上坡 {c}厘米'], slopeDown: ['下り {c}cm', '{c} cm downhill', '내리막 {c}cm', '下坡 {c}厘米'], slopeEven: ['高さはほぼ同じ', 'about level', '높이는 거의 같음', '高度几乎相同'],
  slopeL: ['左へ流れる', 'drifts left', '왼쪽으로 흐름', '向左偏'], slopeR: ['右へ流れる', 'drifts right', '오른쪽으로 흐름', '向右偏'], slopeS: ['横の流れは少ない', 'little sideways drift', '옆 흐름은 적음', '横向偏移很小'],
  slopeSide: ['横から見た坂（ボール → カップ）', 'Side view (ball → cup)', '옆에서 본 경사 (공 → 컵)', '侧面坡度（球 → 球洞）'],
  slopeSideIn: ['横から見た坂（グリーンの入口 → カップ）', 'Side view (green edge → cup)', '옆에서 본 경사 (그린 입구 → 컵)', '侧面坡度（果岭边缘 → 球洞）'],
  close: ['とじる', 'Close', '닫기', '关闭'],
  how6: ['左下の「曲げ」で、ボールを左右に曲げて打てます（点線が曲がって見えます。パターでは使えません）。キー A・D でも変えられます', 'Use the Curve slider (bottom left) to bend the ball left or right; the dotted line shows it. Not available with the putter. Keys A and D also work', '왼쪽 아래 "휘기"로 공을 좌우로 휘어 칠 수 있습니다(점선이 휘어 보입니다. 퍼터는 불가). A·D 키로도 변경', '用左下角的"弧线"可让球向左或向右弯（虚线会显示，推杆不可用）。也可按 A、D 键'],
  how7: ['木に当たると跳ね返ります。低く飛ぶウッドは当たりやすく、高く上がるアイアンなら越えられることがあります', 'Balls bounce off trees. Low wood shots hit them easily; a high iron can carry over', '나무에 맞으면 튕깁니다. 낮게 나는 우드는 맞기 쉽고, 높이 뜨는 아이언은 넘길 수 있습니다', '球碰到树会弹开。木杆球路低容易撞树，铁杆球路高有时能越过'],
  curve: ['曲げ', 'Curve', '휘기', '弧线'], straight: ['まっすぐ', 'straight', '똑바로', '直球'], toL: ['左 {p}%', 'left {p}%', '왼쪽 {p}%', '左 {p}%'], toR: ['右 {p}%', 'right {p}%', '오른쪽 {p}%', '右 {p}%'],
  hitTree: ['木に当たった！', 'Hit a tree!', '나무에 맞았다!', '撞到树了！'],
  how4: ['PC：← → で向き、↑ ↓ で強さ、スペースで打つ。打ったあと画面を押すと早送り', 'PC: ← → direction, ↑ ↓ power, Space to hit. Tap during a shot to fast-forward', 'PC: ← → 방향, ↑ ↓ 세기, 스페이스로 치기. 공이 날 때 누르면 빨리 감기', 'PC：← → 方向，↑ ↓ 力度，空格击球。球飞行时点击可快进'],
  adSlot: ['<b>広告スペース</b>ここに広告が入ります（今は見本の枠です）', '<b>Ad space</b>An ad will go here (this is a sample slot)', '<b>광고 공간</b>여기에 광고가 들어갑니다(지금은 견본)', '<b>广告位</b>这里将放置广告（目前为示例）'],
  wood: ['ウッド', 'Wood', '우드', '木杆'], iron: ['アイアン', 'Iron', '아이언', '铁杆'], putter: ['パター', 'Putter', '퍼터', '推杆'],
  hole: ['ホール', 'Hole', '홀', '洞'],
  wind: ['風', 'Wind', '바람', '风'],
  toPin: ['ピンまで', 'To pin', '핀까지', '距旗杆'],
  yourTurn: ['あなたの番', 'Your shot', '당신 차례', '轮到你'],
  turnOf: ['{n} の番', '{n}\'s shot', '{n} 차례', '轮到 {n}'],
  thinking: ['{n} が考え中…', '{n} is thinking…', '{n} 생각 중…', '{n} 思考中…'],
  waitingOpp: ['{n} が打つのを待っています…', 'Waiting for {n}…', '{n}의 샷을 기다리는 중…', '等待 {n} 击球…'],
  water: ['池ポチャ！ 1打罰', 'Splash! +1 penalty', '퐁당! 1벌타', '落水！罚1杆'],
  oob: ['OB！ 1打罰', 'Out of bounds! +1 penalty', 'OB! 1벌타', '出界！罚1杆'],
  holed: ['{n}：カップイン！（{s}）', '{n}: In the hole! ({s})', '{n}: 홀인! ({s})', '{n}：进洞！（{s}）'],
  pickup: ['{n}：{k}打でギブアップ', '{n}: picked up at {k}', '{n}: {k}타로 기브업', '{n}：{k}杆放弃'],
  ace: ['ホールインワン', 'Hole in one', '홀인원', '一杆进洞'],
  albatross: ['アルバトロス', 'Albatross', '알바트로스', '信天翁'], eagle: ['イーグル', 'Eagle', '이글', '老鹰'], birdie: ['バーディー', 'Birdie', '버디', '小鸟'], parW: ['パー', 'Par', '파', '标准杆'], bogey: ['ボギー', 'Bogey', '보기', '柏忌'], dbogey: ['ダブルボギー', 'Double bogey', '더블 보기', '双柏忌'], over: ['+{k}', '+{k}', '+{k}', '+{k}'],
  card: ['スコア', 'Scorecard', '스코어', '记分卡'],
  total: ['合計', 'Total', '합계', '总计'],
  par: ['パー', 'Par', '파', '标准杆'],
  next: ['次のホールへ', 'Next hole', '다음 홀', '下一洞'],
  win: ['{n} の勝ち！', '{n} wins!', '{n} 승리!', '{n} 获胜！'],
  youWin: ['あなたの勝ち！', 'You win!', '당신의 승리!', '你赢了！'],
  youLose: ['あなたの負け…', 'You lose…', '당신의 패배…', '你输了…'],
  draw: ['引き分け', 'Draw', '무승부', '平局'],
  again: ['もう一度', 'Play again', '한 번 더', '再来一局'],
  menu: ['メニューへ', 'Menu', '메뉴', '菜单'],
  rank: ['{r}位', '#{r}', '{r}위', '第{r}名'],
  youRank: ['あなたは {r}位', 'You placed #{r}', '당신은 {r}위', '你是第{r}名'],
  tieTop: ['同点で1位！', 'Tied for first!', '공동 1위!', '并列第一！'],
  againWait: ['ほかの人の「もう一度」を待っています…（{k}/{n}）', 'Waiting for the others… ({k}/{n})', '다른 사람의 "한 번 더"를 기다리는 중… ({k}/{n})', '等待其他人选择"再来一局"…（{k}/{n}）'],
  oppAgain: ['{n} が「もう一度」を押しました', '{n} wants a rematch', '{n} 님이 "한 번 더"를 눌렀습니다', '{n} 想再来一局'],
  connecting: ['つないでいます…', 'Connecting…', '연결 중…', '连接中…'],
  hostWait: ['相手を待っています。友達に同じ合言葉を入れてもらってください', 'Waiting for your friend. Ask them to enter the same password', '상대를 기다리는 중. 친구에게 같은 암호를 입력해 달라고 하세요', '正在等待对手。请让朋友输入相同的暗号'],
  hostReady: ['{k}/4人。そろったら「スタート」を押してください', '{k}/4 players. Press Start when everyone is here', '{k}/4명. 모두 모이면 "시작"을 누르세요', '{k}/4人。人齐后请按"开始"'],
  left: ['{n} が抜けました', '{n} left', '{n} 님이 나갔습니다', '{n} 已离开'],
  quit: ['退出', 'left', '퇴장', '已退出'],
  playing: ['この合言葉の部屋は試合中です。終わってからもう一度入ってください', 'That room is in the middle of a match. Try again when it ends', '이 암호의 방은 경기 중입니다. 끝난 뒤 다시 들어와 주세요', '该暗号的房间正在比赛中，请结束后再进入'],
  guestWait: ['つながりました。ホスト（{n}）の開始を待っています', 'Connected. Waiting for the host ({n}) to start', '연결됨. 호스트({n})의 시작을 기다리는 중', '已连接。等待房主（{n}）开始'],
  cancel: ['やめる', 'Cancel', '취소', '取消'],
  full: ['この合言葉の部屋はもう4人います。別の合言葉にしてください', 'That room already has 4 players. Try another password', '이 암호의 방은 이미 4명입니다. 다른 암호를 쓰세요', '该暗号的房间已有4人，请换一个暗号'],
  netFail: ['つながりませんでした（{e}）。少し待ってもう一度、または別の合言葉で試してください', 'Could not connect ({e}). Wait a moment and retry, or use another password', '연결하지 못했습니다({e}). 잠시 후 다시 시도하거나 다른 암호를 쓰세요', '无法连接（{e}）。请稍后重试或换一个暗号'],
  loadFail: ['通信の部品を読み込めませんでした。ネットの接続を確かめてください', 'Could not load the network library. Check your connection', '통신 모듈을 불러오지 못했습니다. 인터넷 연결을 확인하세요', '无法加载通信组件，请检查网络'],
  lost: ['相手との接続が切れました', 'Lost connection to your opponent', '상대와의 연결이 끊어졌습니다', '与对手的连接已断开'],
  needPass: ['合言葉を入れてください', 'Enter a password', '암호를 입력하세요', '请输入暗号'],
  you: ['あなた', 'You', '나', '你'],
  pN: ['プレイヤー{i}', 'Player {i}', '플레이어 {i}', '玩家{i}'],
  aiName: ['AI{i}・{l}', 'AI{i} {l}', 'AI{i} {l}', 'AI{i} {l}'],
  tapSkip: ['押すと次へ', 'Tap to continue', '누르면 다음', '点击继续'],
  power: ['強さ', 'Power', '세기', '力度'],
  angle: ['角度', 'Angle', '각도', '角度'],
  lie: ['{s}から：飛距離 {p}%', 'From {s}: {p}% distance', '{s}에서: 비거리 {p}%', '从{s}：距离 {p}%'],
  sand: ['バンカー', 'sand', '벙커', '沙坑'], rough: ['ラフ', 'rough', '러프', '长草区'],
};
const lang = () => (window.I18N ? I18N.lang : 'ja');
function tr(k, v) {
  const row = D[k];
  let s = row ? (row[LANGS.indexOf(lang())] ?? row[0]) : k;
  if (v) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m));
  return s;
}
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ===== 画面の部品 =====
const CSS = `
#golf{position:fixed;inset:0;background:#25602a;overflow:hidden;font-family:"Hiragino Sans","Noto Sans JP",system-ui,sans-serif;color:#13261a}
#gfCv{display:block;width:100%;height:100%;touch-action:none}
#gfBack{position:absolute;top:calc(10px + env(safe-area-inset-top));left:calc(10px + env(safe-area-inset-left));z-index:6;background:rgba(255,255,255,.85);color:#13261a;text-decoration:none;font-size:13px;padding:4px 10px;border-radius:99px}
#gfHud{position:absolute;top:calc(44px + env(safe-area-inset-top));left:calc(10px + env(safe-area-inset-left));right:calc(10px + env(safe-area-inset-right));display:flex;justify-content:space-between;gap:8px;pointer-events:none;font-size:14px;line-height:1.35}
#gfHud .box{background:rgba(255,255,255,.82);border-radius:10px;padding:6px 10px;box-shadow:0 2px 8px rgba(0,0,0,.12)}
#gfHud b{font-size:17px}
#gfScore{display:grid;grid-template-columns:auto auto auto;gap:0 10px;align-items:center}
#gfScore .nm{max-width:9em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#gfScore .on{font-weight:bold}
#gfScore .dot,.gfCard .dot,.gfMembers .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px;vertical-align:1px}
#gfScore .n{text-align:right;font-variant-numeric:tabular-nums}
#gfWind{text-align:right}
#gfWind .arr{display:inline-block;font-size:18px;line-height:1;transition:transform .2s}
#gfTurn{position:absolute;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);background:#13261a;color:#fff;padding:5px 16px;border-radius:99px;font-size:14px;font-weight:bold;white-space:nowrap;z-index:5}
#gfTurn:empty{display:none}
#gfClubs{position:absolute;left:calc(10px + env(safe-area-inset-left));bottom:calc(12px + env(safe-area-inset-bottom));display:flex;gap:6px}
#gfCurve{position:absolute;left:calc(10px + env(safe-area-inset-left));bottom:calc(62px + env(safe-area-inset-bottom));width:146px;box-sizing:border-box;background:rgba(255,255,255,.85);border-radius:10px;padding:5px 10px 3px;font-size:13px}
#gfCurve div{display:flex;justify-content:space-between}
#gfCurve input{width:100%;margin:2px 0 0;height:26px;accent-color:#1f6b35;touch-action:none;cursor:pointer;display:block}
#gfClubs button{font:inherit;font-size:14px;border:0;border-radius:10px;padding:8px 12px;background:rgba(255,255,255,.85);color:#13261a;cursor:pointer}
#gfClubs button.on{background:#13261a;color:#fff}
#gfClubs button:disabled{opacity:.5}
#gfHit{position:absolute;right:calc(10px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));width:min(130px,max(66px,calc(100vw - 260px)));font:inherit;font-size:19px;font-weight:bold;line-height:24px;border:0;border-radius:10px;padding:9px 4px;background:#c74700;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.3);touch-action:manipulation}
#gfHit[hidden]{display:none}
#gfZoom{position:absolute;right:calc(10px + env(safe-area-inset-right));bottom:calc(182px + env(safe-area-inset-bottom));display:flex;gap:6px}
#gfZoom[hidden]{display:none}
#gfZoom button{width:44px;height:44px;font:bold 22px/1 system-ui,sans-serif;border:0;border-radius:10px;padding:0;background:#13261a;color:#fff;cursor:pointer;touch-action:manipulation;box-shadow:0 2px 8px rgba(0,0,0,.25)}
#gfZoom button:disabled{opacity:.4;cursor:default}
#gfToBall{position:absolute;right:calc(10px + env(safe-area-inset-right));bottom:calc(130px + env(safe-area-inset-bottom));font:inherit;font-size:15px;font-weight:bold;border:0;border-radius:10px;padding:10px 14px;background:#13261a;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)}
#gfSlopeBtn{position:absolute;left:calc(10px + env(safe-area-inset-left));bottom:calc(130px + env(safe-area-inset-bottom));font:inherit;font-size:15px;font-weight:bold;border:0;border-radius:10px;padding:10px 14px;background:#13261a;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)}
#gfSlopeBtn[hidden]{display:none}
#gfSlope .gfPanel{max-width:420px;padding:14px}
#gfSlope h2{margin:0 0 8px;font-size:18px;justify-content:space-between}
#gfSlope canvas{display:block;margin:0 auto;border-radius:12px;touch-action:none}
#gfSlopeSum{margin:10px 0 0;font-size:18px;font-weight:bold;line-height:1.5}
#gfSlopeTap{margin:4px 0 10px;font-size:15px;min-height:1.5em}
#gfSlope .cap{margin:0 0 4px;font-size:14px;font-weight:bold}
#gfSlope p.note{font-size:14px}
.gfKey{display:flex;justify-content:space-between;margin:8px 0 0;border-radius:6px;padding:3px 10px;font-size:13px;font-weight:bold;color:#13261a}
#gfAim{position:absolute;right:calc(10px + env(safe-area-inset-right));bottom:calc(62px + env(safe-area-inset-bottom));background:rgba(255,255,255,.85);border-radius:10px;padding:6px 10px;font-size:13px;text-align:right;font-variant-numeric:tabular-nums}
#gfAim:empty{display:none}
@media (max-width:560px){#gfHud{font-size:12.5px}#gfHud b{font-size:15px}}
@media (max-width:350px){#gfCurve{width:112px}#gfAim{font-size:11.5px}}
#gfToast{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);background:rgba(19,38,26,.88);color:#fff;font-size:20px;font-weight:bold;padding:10px 22px;border-radius:14px;pointer-events:none;opacity:0;transition:opacity .25s;text-align:center;white-space:nowrap}
#gfToast.show{opacity:1}
.gfOv{position:absolute;inset:0;z-index:8;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;background:rgba(10,30,18,.55);padding:calc(50px + env(safe-area-inset-top)) 14px calc(30px + env(safe-area-inset-bottom))}
.gfPanel{max-width:560px;margin:0 auto;background:#fbfaf3;border-radius:18px;padding:20px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3)}
.gfPanel h1{margin:0;font:400 40px/1.1 "Dela Gothic One",sans-serif;color:#1f6b35;text-align:center;letter-spacing:.03em}
.gfPanel h1 span{color:#d23b3b}
.gfPanel .lead{text-align:center;color:#55645a;margin:6px 0 14px;font-size:14px}
.gfPanel h2{font-size:16px;margin:18px 0 8px;display:flex;align-items:center;gap:8px}
.gfPanel h2 small{font-weight:400;color:#6b766e;font-size:12px}
.gfPanel p.note{margin:6px 0 0;color:#5d6b62;font-size:12.5px;line-height:1.6}
.gfRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.gfPanel input[type=text]{font:inherit;font-size:16px;padding:8px 10px;border:1px solid #c9cfc3;border-radius:10px;background:#fff;flex:1;min-width:8em;color:#13261a}
.gfBtn{font:inherit;font-size:15px;border:0;border-radius:10px;padding:9px 16px;background:#1f6b35;color:#fff;cursor:pointer;font-weight:bold}
.gfBtn.sub{background:#e4e8df;color:#13261a;font-weight:400}
.gfBtn:disabled{opacity:.5;cursor:default}
.gfOpt{display:inline-flex;align-items:center;gap:6px;font-size:14px;white-space:nowrap}
.gfSeg{display:inline-flex;border:1px solid #c9cfc3;border-radius:10px;overflow:hidden}
.gfSeg button{font:inherit;border:0;background:#fff;padding:6px 14px;cursor:pointer;color:#13261a}
.gfSeg button.on{background:#1f6b35;color:#fff}
.gfLv{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.gfLv button{font:inherit;font-size:13px;border:1px solid #c9cfc3;background:#fff;border-radius:10px;padding:8px 2px;cursor:pointer;line-height:1.3;color:#13261a}
.gfLv button b{display:block;font-size:17px}
.gfLv button.on{background:#1f6b35;color:#fff;border-color:#1f6b35}
.gfLv .star{color:#e0a800}
.gfPanel ul{margin:6px 0 0;padding-left:1.2em;font-size:13.5px;line-height:1.7}
.gfLang{display:flex;justify-content:flex-end}
.gfLang select{font:inherit;font-size:13px;border:1px solid #c9cfc3;border-radius:8px;padding:2px 6px;background:#fff;color:#13261a}
.gfMsg{margin:10px 0 0;padding:10px 12px;background:#eef3ea;border-radius:10px;font-size:14px}
.gfMembers{list-style:none;padding:0!important;margin:10px 0 0!important}
.gfMembers li{padding:6px 4px;border-bottom:1px solid #e2e5dc}
.gfMsg.err{background:#fde8e6;color:#8a1c12}
#gfEndCard{overflow-x:auto}
.gfCard{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums;margin-top:8px}
.gfCard th,.gfCard td{border-bottom:1px solid #e2e5dc;padding:5px 4px;text-align:center}
.gfCard th:first-child,.gfCard td:first-child{text-align:left;max-width:8em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gfCard td.cur{background:#fff6c9}
.gfCard .tot{font-weight:bold}
.gfCard tr>:last-child{position:sticky;right:0;background:#fbfaf3;white-space:nowrap}
.gfCard .u{color:#c0392b}.gfCard .d{color:#1f6b35}
.gfBig{text-align:center;font:400 30px/1.3 "Dela Gothic One",sans-serif;margin:4px 0 6px;color:#1f6b35}
.gfAd{margin-top:16px;border:1px dashed #b7bdb1;border-radius:12px;background:repeating-linear-gradient(45deg,#f1f2ec 0 12px,#ecede6 12px 24px);color:#7b8279;text-align:center;padding:18px 12px;font-size:12.5px;min-height:90px}
.gfAd b{display:block;color:#5c6359;font-size:14px}
.gfCenter{text-align:center;margin-top:14px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
`;

const HTML = `
<canvas id="gfCv"></canvas>
<a id="gfBack" href="#" data-g="back"></a>
<div id="gfTurn"></div>
<div id="gfHud" hidden>
  <div class="box"><div id="gfHole"></div><div id="gfScore"></div></div>
  <div class="box" id="gfWind"></div>
</div>
<div id="gfCurve" hidden><div><span data-g="curve"></span><b id="gfCurveV"></b></div><input type="range" id="gfCurveR" min="-100" max="100" step="5" value="0" aria-label="Curve"></div>
<div id="gfClubs" hidden>
  <button data-club="wood" data-g="wood"></button><button data-club="iron" data-g="iron"></button><button data-club="putter" data-g="putter"></button>
</div>
<button id="gfSlopeBtn" data-g="slopeBtn" hidden></button>
<button id="gfToBall" data-g="toBall" hidden></button>
<div id="gfZoom" hidden><button id="gfZoomOut">−</button><button id="gfZoomIn">＋</button></div>
<button id="gfHit" data-g="hit" hidden></button>
<div id="gfAim"></div>
<div id="gfToast"></div>

<div class="gfOv" id="gfMenu">
  <div class="gfPanel">
    <div class="gfLang"><select id="gfLang" aria-label="Language"></select></div>
    <h1>Golf <span>Duel</span></h1>
    <p class="lead" data-g="sub"></p>
    <div class="gfRow"><label for="gfName" data-g="name" style="font-size:14px"></label><input type="text" id="gfName" maxlength="12" autocomplete="off">
      <span class="gfOpt"><span data-g="holes"></span><span class="gfSeg" id="gfHoles"><button data-h="3">3</button><button data-h="6">6</button><button data-h="9">9</button></span></span>
      <span class="gfOpt"><span data-g="count"></span><span class="gfSeg" id="gfCount"><button data-n="2">2</button><button data-n="3">3</button><button data-n="4">4</button></span></span></div>
    <p class="note" data-g="countNote"></p>

    <h2><span data-g="vsAI"></span> <small data-g="aiNote"></small></h2>
    <div class="gfLv" id="gfLv"></div>
    <div class="gfCenter"><button class="gfBtn" id="gfStartAI" data-g="start"></button></div>

    <h2 data-g="room"></h2>
    <div class="gfRow"><input type="text" id="gfPass" maxlength="40" autocomplete="off" data-gph="pass"><button class="gfBtn" id="gfEnter" data-g="enter"></button></div>
    <p class="note" data-g="roomNote"></p>

    <h2><span data-g="local"></span> <small data-g="localNote"></small></h2>
    <div class="gfRow"><button class="gfBtn sub" id="gfStartLocal" data-g="start"></button></div>

    <h2 data-g="howTo"></h2>
    <ul><li data-g="how1"></li><li data-g="how8"></li><li data-g="how2"></li><li data-g="how3"></li><li data-g="how6"></li><li data-g="how7"></li><li data-g="how5"></li><li data-g="how4"></li></ul>
    <div class="gfAd" data-g="adSlot"></div>
  </div>
</div>

<div class="gfOv" id="gfSlope" hidden>
  <div class="gfPanel" role="dialog" aria-modal="true" aria-labelledby="gfSlopeT">
    <h2><span id="gfSlopeT" data-g="slopeTitle"></span><button class="gfBtn" id="gfSlopeX" data-g="close"></button></h2>
    <canvas id="gfSlopeCv"></canvas>
    <div class="gfKey" id="gfSlopeKey"></div>
    <p id="gfSlopeSum"></p>
    <p id="gfSlopeTap" aria-live="polite"></p>
    <p class="cap" id="gfSlopeSideT"></p>
    <canvas id="gfSlopeSide"></canvas>
    <p class="note"><span data-g="slopeHelp"></span></p>
  </div>
</div>

<div class="gfOv" id="gfRoom" hidden>
  <div class="gfPanel">
    <h2 data-g="room" style="margin-top:0"></h2>
    <div class="gfMsg" id="gfRoomMsg"></div>
    <ul class="gfMembers" id="gfMembers"></ul>
    <div class="gfCenter"><button class="gfBtn" id="gfRoomStart" data-g="start" hidden></button><button class="gfBtn sub" id="gfRoomCancel" data-g="cancel"></button></div>
  </div>
</div>

<div class="gfOv" id="gfEnd" hidden>
  <div class="gfPanel">
    <div class="gfBig" id="gfEndTitle"></div>
    <div id="gfEndCard"></div>
    <div class="gfMsg" id="gfEndMsg" hidden></div>
    <div class="gfCenter" id="gfEndBtns"></div>
    <div class="gfAd" data-g="adSlot" id="gfEndAd"></div>
  </div>
</div>
`;

let root, cv, ctx, W = 0, Hh = 0, DPR = 1, built = false, opened = false, raf = 0;
const $ = (id) => document.getElementById(id);

function build() {
  if (built) return;
  built = true;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  root = $('golf');
  root.innerHTML = HTML;
  cv = $('gfCv'); ctx = cv.getContext('2d');
  // 言語
  const sel = $('gfLang');
  [['ja', '日本語'], ['en', 'English'], ['ko', '한국어'], ['zh', '中文']].forEach(([v, n]) => sel.add(new Option(n, v)));
  sel.addEventListener('change', () => { if (window.I18N) I18N.setLang(sel.value); applyLang(); });
  addEventListener('langchange', applyLang);
  // メニュー
  $('gfName').value = store.get('golf.name', '');
  $('gfName').addEventListener('change', () => store.set('golf.name', $('gfName').value.trim().slice(0, 12)));
  $('gfPass').value = store.get('golf.pass', '');
  root.querySelectorAll('#gfHoles button').forEach(b => b.addEventListener('click', () => { opts.holes = +b.dataset.h; store.set('golf.holes', opts.holes); paintMenu(); }));
  root.querySelectorAll('#gfCount button').forEach(b => b.addEventListener('click', () => { opts.count = +b.dataset.n; store.set('golf.count', opts.count); paintMenu(); }));
  $('gfStartAI').addEventListener('click', () => startLocalMatch('ai'));
  $('gfStartLocal').addEventListener('click', () => startLocalMatch('local'));
  $('gfEnter').addEventListener('click', enterRoom);
  $('gfPass').addEventListener('keydown', e => { if (e.key === 'Enter') enterRoom(); });
  $('gfRoomCancel').addEventListener('click', () => { leaveRoom(); showMenu(); });
  $('gfRoomStart').addEventListener('click', hostStart);
  root.querySelectorAll('#gfClubs button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); setClub(b.dataset.club); }));
  const cr = $('gfCurveR');
  cr.addEventListener('input', () => setCurve(Math.abs(+cr.value) < 10 ? 0 : +cr.value / 100)); // 真ん中の近くは「まっすぐ」に吸いつく
  cr.addEventListener('change', () => { paintCurve(); cr.blur(); }); // 矢印キーがねらいの操作に戻るように
  $('gfHit').addEventListener('click', () => { if (M && M.phase === 'aim' && isMyInput() && !drag) { sfx.unlock(); fire(myShot(M.aim[M.turn])); } });
  $('gfSlopeBtn').addEventListener('click', openSlope);
  $('gfSlopeX').addEventListener('click', closeSlope);
  $('gfSlope').addEventListener('click', (e) => { if (e.target === $('gfSlope')) closeSlope(); });
  $('gfSlopeCv').addEventListener('pointerdown', tapSlope);
  $('gfBack').addEventListener('click', (e) => { e.preventDefault(); location.hash = ''; });
  // 入力
  cv.addEventListener('pointerdown', onDown);
  // 払った直後のタップ（「打つ」など）をブラウザが無視することがあるので、ブラウザ側のスクロール判定を止める
  for (const t of ['touchstart', 'touchmove', 'touchend']) cv.addEventListener(t, (e) => { if (M && e.cancelable) e.preventDefault(); }, { passive: false });
  cv.addEventListener('wheel', (e) => { if (!canPan() || drag) return; e.preventDefault(); const u = e.deltaMode ? 30 : 1; panBy(-e.deltaX * u, -e.deltaY * u); }, { passive: false });
  $('gfToBall').onclick = () => { resetPan(); };
  $('gfZoomIn').onclick = () => setZoom(zoom - 1);
  $('gfZoomOut').onclick = () => setZoom(zoom + 1);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('keydown', onKey);
  addEventListener('resize', () => { resize(); if (slopeV) openSlope(); });
  applyLang();
}
function applyLang() {
  if (!root) return;
  root.querySelectorAll('[data-g]').forEach(el => { el.innerHTML = tr(el.dataset.g); });
  for (const [id, k] of [['gfZoomIn', 'zoomIn'], ['gfZoomOut', 'zoomOut']]) $(id).setAttribute('aria-label', tr(k));
  root.querySelectorAll('[data-gph]').forEach(el => { el.placeholder = tr(el.dataset.gph); });
  $('gfLang').value = lang();
  paintMenu(); paintMembers();
  if (M) { paintHud(); }
  if (slopeV) openSlope();
}
const clampCount = (n) => ([2, 3, 4].includes(n) ? n : 2);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
const opts = { count: clampCount(+store.get('golf.count', '2')), holes: +store.get('golf.holes', '3') || 3, level: +store.get('golf.level', '2') || 2 };

function paintMenu() {
  root.querySelectorAll('#gfHoles button').forEach(b => b.classList.toggle('on', +b.dataset.h === opts.holes));
  root.querySelectorAll('#gfCount button').forEach(b => b.classList.toggle('on', +b.dataset.n === opts.count));
  const cleared = +store.get('golf.cleared', '0') || 0;
  const lv = $('gfLv');
  lv.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement('button');
    b.className = i === opts.level ? 'on' : '';
    b.innerHTML = `<b>${i}${i <= cleared ? '<span class="star">★</span>' : ''}</b>${esc(tr('lv' + i))}`;
    b.addEventListener('click', () => { opts.level = i; store.set('golf.level', i); paintMenu(); });
    lv.appendChild(b);
  }
}
function myRawName() { return $('gfName').value.trim().slice(0, 12); }
function myName() { return myRawName() || tr('you'); }

function show(id) { closeSlope(); $('gfSlopeBtn').hidden = $('gfHit').hidden = true; ['gfMenu', 'gfRoom', 'gfEnd'].forEach(x => { $(x).hidden = x !== id; }); }
function showMenu() {
  M = null; resetPan(); show('gfMenu');
  $('gfHud').hidden = true; $('gfClubs').hidden = true; $('gfCurve').hidden = true; $('gfTurn').textContent = ''; $('gfAim').textContent = ''; $('gfHit').hidden = true;
  menuScene();
}

// ===== 試合の状態 =====
// M.players[i] = { name, kind: 'me'|'ai'|'net'|'local', ball:{x,y}, strokes, done, card:[], gone：部屋から抜けた, quit：抜けたので途中で終わりにした }
let M = null;
let cam = { x: 0, y: 0, vh: 120, rot: Math.PI / 2, th: 0 };
let anim = null, drag = null, toastT = 0, timers = [];
const netQueue = [];
function later(fn, ms) { const id = setTimeout(() => { timers = timers.filter(x => x !== id); fn(); }, ms); timers.push(id); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

function startLocalMatch(mode) {
  store.set('golf.name', $('gfName').value.trim().slice(0, 12));
  leaveRoom();
  const seed = (Math.random() * 4294967296) >>> 0;
  const players = [];
  for (let i = 0; i < opts.count; i++) {
    if (mode === 'local') players.push({ name: (i === 0 && myRawName()) || tr('pN', { i: i + 1 }), kind: 'local' });
    else if (i === 0) players.push({ name: myName(), kind: 'me' });
    else players.push({ name: tr('aiName', { i: opts.count > 2 ? i : '', l: tr('lv' + opts.level) }), kind: 'ai', level: opts.level });
  }
  startMatch(mode, seed, opts.holes, players);
}
function startMatch(mode, seed, holes, players) {
  clearTimers(); netQueue.length = 0;
  M = { mode, seed, holes: GC.makeMatch(seed, holes), hi: -1, players: players.map(p => ({ ...p, ball: { x: 0, y: 0 }, strokes: 0, done: false, card: [], gone: false, quit: false })), turn: 0, curve: 0, order: players.map((p, i) => i), phase: 'idle', C: null, aim: [], again: players.map(() => false) };
  show(null);
  $('gfHud').hidden = false;
  startHole(0);
}
function startHole(i) {
  M.hi = i; M.phase = 'idle';
  const h = M.holes[i];
  M.C = GC.makeHole(h.seed, h.par);
  M.img = renderCourse(M.C);
  for (const p of M.players) { p.ball = { x: M.C.tee.x, y: M.C.tee.y }; p.strokes = 0; p.done = false; }
  // 打つ順：前のホールのスコアが良い人から（同じなら前の順のまま）
  if (i > 0) M.order.sort((a, b) => M.players[a].card[i - 1] - M.players[b].card[i - 1]);
  M.turn = M.order[0];
  M.aim = M.players.map(() => ({ ang: Math.PI / 2, pow: 0.8 }));
  snapCam();
  toast(`${tr('hole')} ${i + 1}　${tr('par')} ${h.par}　${Math.round(distToCup(M.players[0].ball))}m`, 1800);
  paintHud();
  later(beginTurn, 900);
}
function cur() { return M.players[M.turn]; }
function distToCup(b) { return Math.hypot(M.C.cup.x - b.x, M.C.cup.y - b.y); }
function isMyInput() { const k = cur().kind; return k === 'me' || k === 'local'; }

function beginTurn() {
  if (!M) return;
  resetPan();
  const p = cur();
  // クラブの自動選び
  const d = distToCup(p.ball), s = GC.surfAt(M.C, p.ball.x, p.ball.y);
  M.club = s === 'green' || (d < 15 && s !== 'sand' && s !== 'rough') ? 'putter' : d < 135 ? 'iron' : 'wood';
  M.curve = 0;
  M.aim[M.turn].set = false;
  // ねらいの初期値：カップ（遠いときは道の先のフェアウェイ）の方向、だいたい届く強さ
  const a = M.aim[M.turn], t = GC.target(M.C, p.ball);
  a.ang = Math.atan2(t.y - p.ball.y, t.x - p.ball.x);
  a.pow = autoPow(p.ball, a.ang, Math.hypot(t.x - p.ball.x, t.y - p.ball.y));
  if (p.kind === 'ai') {
    M.phase = 'think';
    paintHud();
    later(() => {
      const sh = GC.aiShot(M.C, p.ball, p.level, M.C.wind);
      M.club = sh.club; a.ang = sh.ang; a.pow = sh.pow;
      fire(sh);
    }, 700 + Math.random() * 500);
  } else if (p.kind === 'net') {
    M.phase = 'wait';
    paintHud();
    pumpNet();
  } else {
    M.phase = 'aim';
    paintHud();
  }
}
function autoPow(b, ang, d) {
  const full = GC.preview(M.C, b, { club: M.club, ang, pow: 1 });
  const reach = Math.hypot(full.x - b.x, full.y - b.y) || 1;
  const k = M.club === 'putter' ? Math.sqrt(d / reach) : d / reach;
  return Math.max(0.05, Math.min(1, k));
}
// 打つ（自分・AI）：先に最後まで計算して、ルームなら相手に送る
function fire(sh) {
  const p = cur();
  const from = { x: p.ball.x, y: p.ball.y };
  const r = GC.simulate(M.C, from, sh, M.C.wind, true);
  if (M.mode === 'room') Net.send({ t: 'shot', i: M.turn, h: M.hi, n: p.strokes, club: sh.club, ang: sh.ang, pow: sh.pow, cv: sh.cv || 0, ex: r.x, ey: r.y, st: r.st });
  play(from, sh, r);
}
function play(from, sh, r) {
  resetPan();
  const base = camTarget(true);
  M.phase = 'fly';
  M.last = sh;
  anim = { hits: r.hits.slice(0, 1), pts: r.pts, i: 0, from, r, speed: 1.25, acc: 0, rot: cam.rot, vh: Math.max(base.vh, sh.club === 'putter' ? 30 : 90) };
  sfx.hit(sh.club);
  drag = null;
  paintHud();
}
function finishShot() {
  const { from, r } = anim;
  anim = null;
  const p = cur();
  p.strokes++;
  if (r.st === 'water' || r.st === 'oob') {
    p.strokes++;
    p.ball = { x: from.x, y: from.y };
    if (r.st === 'water') sfx.splash(); else sfx.buzz();
    toast(tr(r.st), 1500);
  } else {
    p.ball = { x: r.x, y: r.y };
    if (r.st === 'holed') {
      p.done = true;
      sfx.cup();
      toast(tr('holed', { n: p.name, s: scoreWord(p.strokes, M.holes[M.hi].par) }), 2000);
    } else sfx.land();
  }
  const mx = maxStrokes();
  if (!p.done && p.strokes >= mx) { p.done = true; p.strokes = mx; toast(tr('pickup', { n: p.name, k: mx }), 1800); }
  advance(r.st === 'holed' ? 1500 : 700);
}
// ギブアップの打数：パーの2倍
function maxStrokes() { return M.holes[M.hi].par * 2; }
function advance(ms) {
  paintHud();
  if (M.players.every(q => q.done)) { M.phase = 'holeEnd'; later(endHole, 1700); return; }
  M.turn = nextTurn();
  M.phase = 'idle';
  later(beginTurn, ms);
}
// 次に打つ人：まだ入れていない人のうち、カップから一番遠い人（同じなら打数の少ない人、それも同じなら打つ順）
function nextTurn() {
  let best = -1, bd = 0;
  for (const i of M.order) {
    const p = M.players[i];
    if (p.done) continue;
    const d = distToCup(p.ball);
    if (best < 0 || d > bd + 0.01 || (Math.abs(d - bd) <= 0.01 && p.strokes < M.players[best].strokes)) { best = i; bd = d; }
  }
  return best;
}
// 順位（同点は同じ順位。途中で抜けた人は最後）
const total = (p) => p.card.reduce((a, b) => a + b, 0);
function ranks() {
  const key = M.players.map(p => total(p) + (p.quit ? 10000 : 0));
  return key.map(k => 1 + key.filter(x => x < k).length);
}
function scoreWord(n, par) {
  if (n === 1) return tr('ace');
  const d = n - par;
  return d <= -3 ? tr('albatross') : d === -2 ? tr('eagle') : d === -1 ? tr('birdie') : d === 0 ? tr('parW') : d === 1 ? tr('bogey') : d === 2 ? tr('dbogey') : tr('over', { k: d });
}
function endHole() {
  for (const p of M.players) p.card[M.hi] = p.strokes;
  const last = M.hi === M.holes.length - 1;
  showCard(last);
}
function showCard(final) {
  show('gfEnd');
  M.phase = final ? 'matchEnd' : 'card';
  $('gfEndCard').innerHTML = cardTable(final);
  const btns = $('gfEndBtns'); btns.innerHTML = '';
  $('gfEndMsg').hidden = true;
  $('gfEndAd').hidden = !final;
  const mk = (k, cls, fn) => { const b = document.createElement('button'); b.className = 'gfBtn' + (cls ? ' ' + cls : ''); b.textContent = tr(k); b.addEventListener('click', fn); btns.appendChild(b); return b; };
  if (!final) {
    $('gfEndTitle').textContent = `${tr('hole')} ${M.hi + 1} / ${M.holes.length}`;
    const hi = M.hi; // ボタンと自動の両方で進んで、ホールが1つ飛ぶのを防ぐ
    const go = () => { if (M && M.phase === 'card' && M.hi === hi) { show(null); startHole(M.hi + 1); } };
    mk('next', '', go);
    later(go, 4500);
    return;
  }
  const rk = ranks();
  const top = M.players.filter((p, i) => rk[i] === 1);
  const meIdx = M.players.findIndex(p => p.kind === 'me');
  const two = M.players.length === 2, won = top.length === 1 && rk[meIdx] === 1;
  let title;
  if (won) title = tr('youWin');
  else if (top.length === M.players.length) title = tr('draw');
  else if (meIdx < 0) title = top.length === 1 ? tr('win', { n: top[0].name }) : `${tr('tieTop')} ${top.map(p => p.name).join('・')}`;
  else if (rk[meIdx] === 1) title = tr('tieTop');
  else title = two ? tr('youLose') : tr('youRank', { r: rk[meIdx] });
  $('gfEndTitle').textContent = title;
  if (won) sfx.fanfare();
  if (M.mode === 'ai' && won) {
    const lv = M.players[1].level;
    if (lv > (+store.get('golf.cleared', '0') || 0)) store.set('golf.cleared', lv);
  }
  const ag = mk('again', '', () => {
    if (M.mode === 'room') {
      M.again[meIdx] = true;
      Net.send({ t: 'again', i: meIdx });
      ag.disabled = true;
      paintAgain();
      maybeRematch();
    } else {
      const ps = M.players.map(p => ({ name: p.name, kind: p.kind, level: p.level }));
      startMatch(M.mode, (Math.random() * 4294967296) >>> 0, M.holes.length, ps);
    }
  });
  ag.id = 'gfAgain';
  mk('menu', 'sub', () => { leaveRoom(); showMenu(); });
  if (M.mode === 'room') paintAgain();
}
// 結果の画面：再戦を待っている人数（部屋がなくなったら再戦はできない）
function paintAgain(from) {
  if (!M || M.phase !== 'matchEnd') return;
  const el = $('gfEndMsg');
  if (M.closed) { el.hidden = false; el.textContent = tr('lost'); $('gfAgain').disabled = true; return; }
  const here = M.players.map((p, i) => i).filter(i => !M.players[i].gone);
  const yes = here.filter(i => M.again[i]);
  const me = M.players.findIndex(p => p.kind === 'me');
  const other = from !== undefined && M.again[from] ? from : yes.find(i => i !== me);
  el.hidden = !yes.length;
  if (M.again[me]) el.textContent = tr('againWait', { k: yes.length, n: here.length });
  else if (other !== undefined) el.textContent = tr('oppAgain', { n: M.players[other].name });
}
const dot = (i) => `<span class="dot" style="background:${COLORS[i]}"></span>`;
function cardTable(final) {
  const n = M.holes.length;
  let h = '<table class="gfCard"><tr><th></th>';
  for (let i = 0; i < n; i++) h += `<th>${i + 1}</th>`;
  h += `<th>${esc(tr('total'))}</th></tr><tr><td>${esc(tr('par'))}</td>`;
  let pt = 0;
  for (let i = 0; i < n; i++) { h += `<td>${M.holes[i].par}</td>`; pt += M.holes[i].par; }
  h += `<td class="tot">${pt}</td></tr>`;
  // 最後の結果は順位の順に並べる
  const rk = ranks(), idx = M.players.map((p, i) => i);
  if (final) idx.sort((a, b) => rk[a] - rk[b]);
  for (const i of idx) {
    const p = M.players[i];
    h += `<tr><td>${final ? `<b>${esc(tr('rank', { r: rk[i] }))}</b> ` : ''}${dot(i)}${esc(p.name)}${p.quit ? ` <small>(${esc(tr('quit'))})</small>` : ''}</td>`;
    let s = 0, sp = 0;
    for (let i = 0; i < n; i++) {
      const v = p.card[i];
      if (v == null) { h += '<td>-</td>'; continue; }
      s += v; sp += M.holes[i].par;
      h += `<td class="${i === M.hi ? 'cur ' : ''}${v > M.holes[i].par ? 'u' : v < M.holes[i].par ? 'd' : ''}">${v}</td>`;
    }
    const rel = s - sp;
    h += `<td class="tot">${s} <small>(${rel > 0 ? '+' + rel : rel === 0 ? 'E' : rel})</small></td></tr>`;
  }
  return h + '</table>';
}

// ===== 入力 =====
// 画面は回っている（次にねらう方向が上）。画面の向き → コースの向きに直して使う
function setClub(c) {
  if (!M || M.phase !== 'aim' || !isMyInput()) return;
  M.club = c;
  paintHud();
}
function setCurve(v) {
  if (!M || M.phase !== 'aim' || !isMyInput()) return;
  M.curve = Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
  $('gfCurveV').textContent = curveText();
  paintAim();
}
function curveText() { const p = Math.round(Math.abs(M.curve) * 100); return p ? tr(M.curve < 0 ? 'toL' : 'toR', { p }) : tr('straight'); }
function paintCurve() {
  const on = M && M.phase === 'aim' && isMyInput() && M.club !== 'putter';
  $('gfCurve').hidden = !on;
  if (on) { $('gfCurveR').value = Math.round(M.curve * 100); $('gfCurveV').textContent = curveText(); }
}
function screenVecToWorld(dX, dY) {
  const rx = dX, ry = -dY, c = Math.cos(cam.th), s = Math.sin(cam.th);
  return { x: rx * c + ry * s, y: -rx * s + ry * c };
}
// 画面のスクロール：pan＝カメラをずらした量（m）。打つ・番が変わる・「ボールへ戻る」で 0 に戻る
let pan = { x: 0, y: 0 }, tipped = false;
const PAN_GAIN = 1.3; // スクロールの感度（指の動きの何倍動くか）
const GRAB = 80; // ボールからこの近さ（px）で押したら「ねらう」、それ以外は「スクロール」
const canPan = () => !!(M && M.C && !anim && (M.phase === 'aim' || M.phase === 'wait'));
// 拡大・縮小：zoom＝−1（1段階拡大）〜0（ふつう）〜3（3段階縮小）。数字は画面に見える長さの倍率
const ZOOM = { '-1': 1 / 1.6, 0: 1, 1: 1.6, 2: 2.5, 3: 3.8 };
let zoom = 0;
const fingers = new Map(); let pinch = null; // 2本指：広げると拡大、つまむと縮小（1段階ずつ）
function resetPan() { pan = { x: 0, y: 0 }; zoom = 0; paintView(); }
function paintView() {
  const on = canPan() && !slopeV;
  $('gfZoom').hidden = !on;
  $('gfZoomIn').disabled = zoom <= -1; $('gfZoomOut').disabled = zoom >= 3;
  $('gfToBall').hidden = !on || (!zoom && Math.hypot(pan.x, pan.y) * Hh / cam.vh < 40);
}
function setZoom(z) {
  z = clamp(z, -1, 3);
  if (!canPan() || z === zoom) return;
  const a = camTarget(true), moved = pan.x || pan.y; zoom = z;
  const b = camTarget(true);
  if (moved) pan = { x: pan.x + a.x - b.x, y: pan.y + a.y - b.y }; // 動かしたあとは、今見ている所を中心に
  paintView();
}
function panBy(dX, dY) { // dX,dY：指が動いた量（px）
  const v = screenVecToWorld(dX * PAN_GAIN, dY * PAN_GAIN), k = Hh / cam.vh, t = camTarget(true), C = M.C;
  // 動かせる範囲は、コース全体を囲む四角（画面の縦横に合わせる。道の形に沿わせると途中で引っかかる）
  const c = Math.cos(t.rot), n = Math.sin(t.rot), up = (x, y) => x * c + y * n, side = (x, y) => x * n - y * c;
  let u0 = up(t.x, t.y), u1 = u0, s0 = side(t.x, t.y), s1 = s0;
  for (let i = 0; i <= C.n; i++) { const u = up(C.X[i], C.Y[i]), q = side(C.X[i], C.Y[i]); u0 = Math.min(u0, u - 20); u1 = Math.max(u1, u + 20); s0 = Math.min(s0, q - 20); s1 = Math.max(s1, q + 20); }
  const x = t.x + pan.x - v.x / k, y = t.y + pan.y - v.y / k, u = clamp(up(x, y), u0, u1), q = clamp(side(x, y), s0, s1);
  const nx = u * c + q * n - t.x, ny = u * n - q * c - t.y;
  cam.x += nx - pan.x; cam.y += ny - pan.y; pan = { x: nx, y: ny };
  paintView();
}
const fingerGap = () => { const [a, b] = [...fingers.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); };
function onDown(e) {
  sfx.unlock();
  if (!M) return;
  if (M.phase === 'fly' && anim) { anim.speed = anim.speed > 2 ? 1.25 : 4; return; }
  if (e.isPrimary) { fingers.clear(); pinch = null; drag = null; } // 前の指が離れたのを受け取れなかったときのため
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2 && canPan()) {
    if (drag && drag.moved) { const a = M.aim[M.turn]; a.ang = drag.ang; a.pow = drag.pow; paintAim(); } // ねらいの途中なら元に戻す
    drag = null; pinch = { d: fingerGap() };
    return;
  }
  if (pinch) return;
  if (drag || !canPan()) return;
  const r = cv.getBoundingClientRect(), b = cur().ball, [bx, by] = w2s(b.x, b.y);
  if (M.phase !== 'aim' || !isMyInput() || Math.hypot(e.clientX - r.left - bx, e.clientY - r.top - by) > GRAB) {
    drag = { pan: true, x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 };
    return;
  }
  const a = M.aim[M.turn];
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, ang: a.ang, pow: a.pow };
}
function onMove(e) {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && M && fingers.size >= 2) {
    const g = fingerGap(), q = g / pinch.d;
    if (q > 1.35 || q < 1 / 1.35) { setZoom(zoom + (q > 1 ? -1 : 1)); pinch.d = g; }
    return;
  }
  if (!drag || !M || e.pointerId !== drag.id) return;
  if (drag.pan) {
    if (!canPan()) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.hypot(dx, dy);
    panBy(dx, dy);
    if (!tipped && drag.far > 60 && M.phase === 'aim' && isMyInput()) { tipped = true; toast(tr('pullTip'), 2000); }
    return;
  }
  if (M.phase !== 'aim') return;
  const dX = drag.x - e.clientX, dY = drag.y - e.clientY; // 引いた向きの反対＝打つ向き
  const len = Math.hypot(dX, dY);
  const full = Math.min(W, Hh) * 0.38;
  const a = M.aim[M.turn];
  // 押しただけや小さなブレでは変えない。引っぱってから元の所へ戻すと、引っぱる前のねらいに戻る
  if (len < (drag.moved ? 8 : 16)) {
    if (drag.moved) { a.ang = drag.ang; a.pow = drag.pow; drag.moved = false; paintAim(); }
    return;
  }
  const v = screenVecToWorld(dX, dY);
  a.ang = Math.atan2(v.y, v.x);
  a.pow = Math.min(1, len / full);
  drag.moved = true;
  paintAim();
}
const myShot = (a) => ({ club: M.club, ang: a.ang, pow: a.pow, cv: M.club === 'putter' ? 0 : M.curve });
// 離してもまだ打たない。ねらいを残して、「打つ」で打つ（曲げやクラブを後から直せるように）
function onUp(e) {
  fingers.delete(e.pointerId);
  if (!fingers.size) pinch = null;
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (d.pan) return;
  if (!M || M.phase !== 'aim' || !isMyInput()) return;
  if (d.moved) M.aim[M.turn].set = true;
  paintAim();
}
function onKey(e) {
  if (!opened || !M) return;
  if (slopeV) { if (e.key === 'Escape') closeSlope(); return; } // 傾きを見ている間は打たない
  if (e.target && e.target.tagName === 'INPUT') return;
  if (M.phase === 'fly' && (e.key === ' ' || e.key === 'Enter') && anim) { anim.speed = 4; e.preventDefault(); return; }
  if (M.phase !== 'aim' || !isMyInput()) return;
  const a = M.aim[M.turn];
  const step = e.shiftKey ? 0.2 : 1;
  const k = e.key;
  if (k === '+' || k === '=' || k === ';') setZoom(zoom - 1); else if (k === '-') setZoom(zoom + 1);
  else if (k === '1') setClub('wood'); else if (k === '2') setClub('iron'); else if (k === '3') setClub('putter');
  else if (k === 'a' || k === 'A') { setCurve(M.curve - 0.1); paintCurve(); } else if (k === 'd' || k === 'D') { setCurve(M.curve + 0.1); paintCurve(); }
  else if (k === 'ArrowLeft') a.ang += step * Math.PI / 180;
  else if (k === 'ArrowRight') a.ang -= step * Math.PI / 180;
  else if (k === 'ArrowUp') a.pow = Math.min(1, a.pow + step * 0.01);
  else if (k === 'ArrowDown') a.pow = Math.max(0.01, a.pow - step * 0.01);
  else if (k === ' ' || k === 'Enter') { sfx.unlock(); fire(myShot(a)); }
  else return;
  if (k.startsWith('Arrow')) a.set = true;
  e.preventDefault();
  paintAim();
}

// ===== HUD =====
const COLORS = ['#ff5d8f', '#3a7bff', '#f08a00', '#8e44d6'];
function paintHud() {
  if (!M || !M.C) return;
  paintView();
  const h = M.holes[M.hi];
  const p = cur();
  $('gfHole').innerHTML = `<b>${esc(tr('hole'))} ${M.hi + 1}</b>/${M.holes.length}　${esc(tr('par'))} ${h.par}　<small>${esc(tr('toPin'))} ${Math.round(distToCup(p.ball))}m</small>`;
  let sc = '';
  M.players.forEach((q, i) => {
    const tot = total(q);
    sc += `<span class="nm ${i === M.turn && !q.done ? 'on' : ''}">${dot(i)}${esc(q.name)}</span><span class="n">${q.strokes}${q.done ? ' ✓' : ''}</span><span class="n" style="color:#6b766e">${tot}</span>`;
  });
  $('gfScore').innerHTML = sc;
  $('gfWind').innerHTML = `${esc(tr('wind'))}<br><span class="arr" id="gfWindArr">${M.C.wind.s ? '➜' : '・'}</span> <b>${M.C.wind.s.toFixed(1)}</b>m/s`;
  windDeg = null;
  let turn = '';
  if (M.phase === 'think') turn = tr('thinking', { n: p.name });
  else if (M.phase === 'wait') turn = tr('waitingOpp', { n: p.name });
  else if (M.phase === 'aim' || M.phase === 'idle' || M.phase === 'fly') turn = p.kind === 'me' ? tr('yourTurn') : tr('turnOf', { n: p.name });
  $('gfTurn').textContent = (M.phase === 'card' || M.phase === 'matchEnd' || M.phase === 'holeEnd') ? '' : turn;
  const mine = M.phase === 'aim' && isMyInput();
  $('gfClubs').hidden = !mine;
  $('gfSlopeBtn').hidden = !(mine && distToCup(p.ball) < SLOPE_FROM);
  if (!mine) closeSlope();
  paintCurve();
  root.querySelectorAll('#gfClubs button').forEach(b => b.classList.toggle('on', b.dataset.club === M.club));
  paintAim();
}
// 風の矢印は画面の回転に合わせて回す
let windDeg = null;
function turnWind() {
  const el = $('gfWindArr');
  if (!el || !M || !M.C.wind.s) return;
  const deg = -(Math.atan2(M.C.wind.y, M.C.wind.x) + cam.th) * 180 / Math.PI;
  if (windDeg !== null && Math.abs(deg - windDeg) < 1) return;
  windDeg = deg;
  el.style.transform = `rotate(${deg.toFixed(1)}deg)`;
}
function paintAim() {
  const el = $('gfAim');
  if (!M || M.phase !== 'aim' || !isMyInput()) { el.textContent = ''; $('gfHit').hidden = true; return; }
  $('gfHit').hidden = !M.aim[M.turn].set; // ねらいを決めるまでは出さない
  const a = M.aim[M.turn], b = cur().ball;
  const s = GC.surfAt(M.C, b.x, b.y);
  const pv = GC.preview(M.C, b, myShot(a));
  const d = Math.round(Math.hypot(pv.x - b.x, pv.y - b.y));
  let html = `${esc(tr('power'))} <b>${Math.round(a.pow * 100)}%</b>　${esc(tr(pv.roll ? 'rollTo' : 'carry', { d }))}`;
  const lm = GC.lieMul(s, M.club);
  if (lm < 1 && (s === 'sand' || s === 'rough')) html += `<br><small>${esc(tr('lie', { s: tr(s), p: Math.round(lm * 100) }))}</small>`;
  if (pv.roll && s === 'green') html += `<br><small>${esc(tr('slopeNote'))}</small>`;
  el.innerHTML = html;
}
function toast(msg, ms) {
  const el = $('gfToast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), ms || 1500);
}

// ===== グリーンの傾きを詳しく見る画面 =====
const SLOPE_FROM = 160; // カップまでこの距離（m）より近いとボタンを出す（1打で届くくらい）
// 坂の色（急なほど黄 → 赤）と、高さ LINE_H ごとの等高線。返り値 [r,g,b,濃さ]。lw＝線の太さ（m）、soft＝線のぼかし（m）
const LINE_H = 0.1, TINT = [[190, 232, 170], [250, 226, 110], [247, 150, 70], [226, 70, 60]];
function slopeInk(C, x, y, lw, soft) {
  const s = GC.slopeAt(C, x, y), g = Math.hypot(s.x, s.y) / 9.8, h = GC.heightAt(C, x, y) / LINE_H;
  const t = clamp((g * 100 - 1.5) / 3, 0, 1) * 3, i = Math.min(2, Math.floor(t)), f = t - i;
  const off = Math.abs(h - Math.round(h)) * LINE_H / Math.max(g, 0.004); // いちばん近い線までの距離（m）
  const ln = clamp((lw / 2 + soft - off) / soft, 0, 1);
  return [0, 1, 2].map(k => TINT[i][k] + (TINT[i + 1][k] - TINT[i][k]) * f).concat(t / 3, ln);
}
// グリーンの上に重ねる絵（ホールごとに1回だけ作る）
function slopeLayer(C) {
  if (C.ink) return C.ink;
  const g = C.green, q = 14, half = g.reach * 1.2, N = Math.ceil(half * 2 * q), cv = document.createElement('canvas'); cv.width = cv.height = N;
  const im = new ImageData(N, N), d = im.data;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
    const x = g.x - half + (i + 0.5) / q, y = g.y + half - (j + 0.5) / q, dp = GC.depth(g, x, y);
    if (dp >= 1) continue;
    const c = slopeInk(C, x, y, 0.1, 0.09), fade = clamp((1 - dp) / 0.06, 0, 1), a = 0.1 + c[3] * 0.72, l = c[4] * 0.6;
    const al = l + a * (1 - l), m = [20, 60, 30];
    for (let k = 0; k < 3; k++) d[o + k] = (m[k] * l + c[k] * a * (1 - l)) / al;
    d[o + 3] = 255 * al * fade;
  }
  cv.getContext('2d').putImageData(im, 0, 0);
  return (C.ink = { cv, half });
}
// 「高」「低」を書く所：グリーンの中で ok(x, y) が true の点から、いちばん高い所と低い所。ほとんど平らなら書かない
function slopeEnds(C, ok) {
  const g = C.green, R = g.reach; let hi = null, lo = null;
  for (let x = g.x - R; x <= g.x + R; x += 0.5) for (let y = g.y - R; y <= g.y + R; y += 0.5) {
    if (GC.depth(g, x, y) > 0.82 || !ok(x, y)) continue;
    const h = GC.heightAt(C, x, y);
    if (!hi || h > hi.h) hi = { w: 'slopeHi', h, x, y };
    if (!lo || h < lo.h) lo = { w: 'slopeLo', h, x, y };
  }
  return hi && hi.h - lo.h > 0.03 ? [hi, lo] : [];
}
function slopeWord(q, s, x, y, z) {
  q.font = `bold ${z}px system-ui,sans-serif`; q.textAlign = 'center'; q.lineJoin = 'round'; q.lineWidth = 4; q.strokeStyle = 'rgba(255,255,255,.92)'; q.strokeText(s, x, y); q.fillStyle = '#13261a'; q.fillText(s, x, y);
}
let slopeV = null; // 開いている間だけ { w2p, p2w, pic, S, mark }
const gradeOf = (C, x, y) => { const s = GC.slopeAt(C, x, y); return Math.hypot(s.x, s.y) / 9.8 * 100; };
function closeSlope() { if (!slopeV) return; slopeV = null; $('gfSlope').hidden = true; }
function openSlope() {
  if (!M || !M.C || M.phase !== 'aim' || !isMyInput()) return;
  const C = M.C, g = C.green, b = cur().ball, d = distToCup(b);
  $('gfSlope').hidden = false; drag = null;
  const c = $('gfSlopeCv'), S = Math.round(Math.min($('gfSlope').clientWidth - 56, 392, Math.max(240, Hh * 0.5)));
  const onG = GC.surfAt(C, b.x, b.y) === 'green';
  // ボールからカップへ向かう方が上。近くにいるときはボールも入るように広げる
  const rot = d > 0.5 ? Math.atan2(C.cup.y - b.y, C.cup.x - b.x) : cam.rot, th = Math.PI / 2 - rot, co = Math.cos(th), si = Math.sin(th);
  let R = 0;
  for (let a = 0; a < 6.28; a += 0.1) { let q = 0; while (q < g.reach * 1.3 && GC.depth(g, g.x + Math.cos(a) * q, g.y + Math.sin(a) * q) <= 1) q += 0.25; R = Math.max(R, q); }
  const bd = Math.hypot(b.x - g.x, b.y - g.y), half = (bd < R + 10 ? Math.max(R, bd) : R) + 1.5, k = S / 2 / half;
  const w2p = (x, y) => { const dx = x - g.x, dy = y - g.y; return [S / 2 + (dx * co - dy * si) * k, S / 2 - (dx * si + dy * co) * k]; };
  const p2w = (px, py) => { const X = (px - S / 2) / k, Y = (S / 2 - py) / k; return [g.x + X * co + Y * si, g.y - X * si + Y * co]; };
  // 色（勾配）と、高さ10cmごとの線
  const N = Math.round(S * DPR), pic = document.createElement('canvas'); pic.width = pic.height = N;
  const im = new ImageData(N, N), D8 = im.data, px1 = 1 / (k * DPR);
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
    const [x, y] = p2w((i + 0.5) / DPR, (j + 0.5) / DPR);
    let c = [63, 143, 58], l = 0;
    if (GC.depth(g, x, y) <= 1) { c = slopeInk(C, x, y, 1.6 / k, px1); l = c[4] * 0.65; }
    D8[o] = c[0] * (1 - l) + 19 * l; D8[o + 1] = c[1] * (1 - l) + 38 * l; D8[o + 2] = c[2] * (1 - l) + 26 * l; D8[o + 3] = 255;
  }
  pic.getContext('2d').putImageData(im, 0, 0);
  c.width = c.height = N; c.style.width = c.style.height = S + 'px';
  // いちばん高い所と低い所（ふち・カップ・ボールの近くは文字がかぶるので避ける）
  const ends = slopeEnds(C, (x, y) => Math.hypot(x - C.cup.x, y - C.cup.y) * k > 40 && Math.hypot(x - b.x, y - b.y) * k > 28);
  slopeV = { ends, C, b, S, k, w2p, p2w, pic, mark: null };
  $('gfSlopeKey').innerHTML = `<span>${esc(tr('gentle'))} 1.5%</span><span>3%</span><span>${esc(tr('steepW'))} 4.5%〜</span>`;
  $('gfSlopeKey').style.background = `linear-gradient(90deg,${TINT.map(q => `rgb(${q})`)})`;
  $('gfSlopeTap').textContent = tr('slopeTap');
  // ボール → カップの坂（ボールがグリーンの外なら、グリーンに入る所から）
  const n = 60, at = (t) => [b.x + (C.cup.x - b.x) * t, b.y + (C.cup.y - b.y) * t];
  let t0 = 0;
  if (!onG) { t0 = 1; while (t0 > 0.002 && GC.depth(g, ...at(t0 - 0.002)) <= 1) t0 -= 0.002; }
  const hs = []; let side = 0;
  for (let i = 0; i <= n; i++) { const [x, y] = at(t0 + (1 - t0) * i / n), s = GC.slopeAt(C, x, y); side += (s.x * Math.sin(rot) - s.y * Math.cos(rot)) / (n + 1); hs.push(GC.heightAt(C, x, y)); }
  const cm = Math.round((hs[n] - hs[0]) * 100), sp = side / 9.8 * 100; // sp：右が＋
  $('gfSlopeSum').innerHTML = [`${tr('toPin')} ${d < 10 ? d.toFixed(1) : Math.round(d)}m`, Math.abs(cm) < 2 ? tr('slopeEven') : tr(cm > 0 ? 'slopeUp' : 'slopeDown', { c: Math.abs(cm) }), Math.abs(sp) < 0.5 ? tr('slopeS') : tr(sp > 0 ? 'slopeR' : 'slopeL')].map(t => `<span style="white-space:nowrap">${esc(t)}</span>`).join(' ・ ');
  $('gfSlopeSideT').textContent = tr(onG ? 'slopeSide' : 'slopeSideIn');
  drawSlopeMap(); drawSlopeSide(hs, S, d * (1 - t0));
}
function drawSlopeMap() {
  const { C, b, S, k, w2p, p2w, pic, mark } = slopeV, q = $('gfSlopeCv').getContext('2d');
  q.setTransform(DPR, 0, 0, DPR, 0, 0); q.drawImage(pic, 0, 0, S, S); q.lineCap = q.lineJoin = 'round';
  const [bx, by] = w2p(b.x, b.y), [cx, cy] = w2p(C.cup.x, C.cup.y);
  q.setLineDash([2, 7]); q.lineWidth = 3; q.strokeStyle = '#13261a'; q.beginPath(); q.moveTo(bx, by); q.lineTo(cx, cy); q.stroke(); q.setLineDash([]);
  for (const e of slopeV.ends) { const [px, py] = w2p(e.x, e.y); slopeWord(q, tr(e.w), px, py + 6, 18); }
  q.fillStyle = '#111'; q.beginPath(); q.arc(cx, cy, Math.max(5, 0.45 * k), 0, 7); q.fill();
  q.strokeStyle = '#fff'; q.lineWidth = 2.5; q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx, cy - 26); q.stroke();
  q.fillStyle = '#e8372c'; q.beginPath(); q.moveTo(cx, cy - 26); q.lineTo(cx + 14, cy - 21); q.lineTo(cx, cy - 16); q.fill();
  q.fillStyle = '#fff'; q.strokeStyle = COLORS[M.turn]; q.lineWidth = 3; q.beginPath(); q.arc(bx, by, 7, 0, 7); q.fill(); q.stroke();
  if (mark) { const [x, y] = w2p(...mark); q.strokeStyle = '#fff'; q.lineWidth = 6; q.beginPath(); q.arc(x, y, 11, 0, 7); q.stroke(); q.strokeStyle = '#13261a'; q.lineWidth = 3; q.stroke(); }
}
function tapSlope(e) {
  if (!slopeV) return;
  const r = $('gfSlopeCv').getBoundingClientRect(), p = slopeV.p2w(e.clientX - r.left, e.clientY - r.top), C = slopeV.C;
  const ok = GC.depth(C.green, p[0], p[1]) <= 1;
  slopeV.mark = ok ? p : null;
  const gr = gradeOf(C, p[0], p[1]).toFixed(1);
  $('gfSlopeTap').textContent = ok ? tr('slopeHere', { p: gr, c: gr }) : tr('slopeTap');
  drawSlopeMap();
}
// 横から見た坂。高さは見やすいように大きく描く（一番高い所と低い所の差は cm で書く）
function drawSlopeSide(hs, S, len) {
  const c = $('gfSlopeSide'), q = c.getContext('2d'), H = 84, m = 16;
  c.width = Math.round(S * DPR); c.height = H * DPR; c.style.width = S + 'px'; c.style.height = H + 'px';
  q.setTransform(DPR, 0, 0, DPR, 0, 0); q.fillStyle = '#e8f1f5'; q.fillRect(0, 0, S, H);
  const lo = Math.min(...hs), hi = Math.max(...hs), ky = Math.min(40 / Math.max(hi - lo, 0.01), (S - 2 * m) / Math.max(len, 0.1) * 12);
  const X = (i) => m + (S - 2 * m) * i / (hs.length - 1), Y = (h) => 72 - (h - lo) * ky;
  q.fillStyle = '#62c24f'; q.beginPath(); q.moveTo(0, H); q.lineTo(0, Y(hs[0])); hs.forEach((h, i) => q.lineTo(X(i), Y(h))); q.lineTo(S, Y(hs[hs.length - 1])); q.lineTo(S, H); q.fill();
  const x = X(hs.length - 1), y = Y(hs[hs.length - 1]);
  q.strokeStyle = '#13261a'; q.lineWidth = 2; q.beginPath(); q.moveTo(x, y); q.lineTo(x, y - 22); q.stroke();
  q.fillStyle = '#e8372c'; q.beginPath(); q.moveTo(x, y - 22); q.lineTo(x - 12, y - 17); q.lineTo(x, y - 12); q.fill();
  q.fillStyle = '#fff'; q.strokeStyle = COLORS[M.turn]; q.lineWidth = 2.5; q.beginPath(); q.arc(m, Y(hs[0]) - 6, 5, 0, 7); q.fill(); q.stroke();
}

// ===== コースの絵（ホールごとに1回、1ピクセルずつ地面の種類を調べて塗る） =====
const SURF_RGB = { tee: [111, 208, 92], fairway: [98, 194, 79], rough: [63, 143, 58], sand: [232, 213, 155], green: [127, 220, 106], water: [47, 134, 214], oob: [38, 84, 38] };
// 全体の絵と、近くで見てもぼやけない細かい絵（グリーンのまわり・池・バンカー）
function renderCourse(C) {
  const xa = C.box.xa - 16, xb = C.box.xb + 16, ya = C.box.ya - 16, yb = C.box.yb + 16;
  const im = paintArea(C, xa, ya, xb, yb, Math.min(3, 3000 / (yb - ya), Math.sqrt(3e6 / ((yb - ya) * (xb - xa)))));
  // OB の森（ラフの木は、近づいてもぼやけないように draw で毎回描く）
  const g = im.cv.getContext('2d'), PX = im.PX;
  const toPx = (x, y) => [(x - xa) * PX, (yb - y) * PX];
  for (const t of woods().list) for (let x = t.x + Math.floor((xa - 9) / WOOD) * WOOD; x < xb + 9; x += WOOD) for (let y = t.y + Math.floor((ya - 9) / WOOD) * WOOD; y < yb + 9; y += WOOD) {
    if (x < xa - 9 || y < ya - 9 || GC.near(C, clamp(x, C.box.xa, C.box.xb), clamp(y, C.box.ya, C.box.yb)).off < C.obW + 22) continue;
    const [px, py] = toPx(x, y); drawTree(g, t, px, py, PX);
  }
  for (const t of C.trees) if (!t.in) { const [px, py] = toPx(t.x, t.y); drawTree(g, t, px, py, PX); }
  // ティーマーク
  g.fillStyle = '#fff';
  for (const tx of [-3, 3]) { const [px, py] = toPx(C.tee.x + tx, C.tee.y + 2); g.beginPath(); g.arc(px, py, 0.5 * PX, 0, 7); g.fill(); }
  const q = C.greenR + 12;
  // 細かい絵は1コマに1枚ずつ、ボールに近いものから作る（ホールの始まりで待たせないため）
  im.near = [];
  im.todo = [...C.waters, ...C.bunkers].map(e => ({ x: e.x, y: e.y, make: () => { const o = e.reach + 3; return paintArea(C, e.x - o, e.y - o, e.x + o, e.y + o, 6, true); } }));
  im.todo.push({ x: C.green.x, y: C.green.y, make: () => paintArea(C, C.green.x - q, C.green.y - q, C.green.x + q, C.green.y + q, 10), last: true });
  return im;
}
// コースの絵の外側に敷く森（160 m 四方の繰り返し）。絵の中の、道から遠い所にも同じ木を描いてつなげる
const WOOD = 160; let woodT = null;
function farTrees() { const R = GC.rng(53); return Array.from({ length: 260 }, () => ({ x: R() * WOOD, y: R() * WOOD, r: 2.5 + R() * 3, v: Math.floor(R() * 4) })); }
function woods() {
  if (woodT) return woodT;
  const PX = 3, N = WOOD * PX, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, q = SURF_RGB.oob, list = farTrees();
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
    const m = 0.88 + mottle((i + 0.5) / PX / 5, (WOOD - (j + 0.5) / PX) / 5) * 0.16 + (((i * 73856093) ^ (j * 19349663)) >>> 0) % 1000 / 1000 * 0.06;
    d[o] = q[0] * m; d[o + 1] = q[1] * m; d[o + 2] = q[2] * m; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (const t of list) for (const a of [-WOOD, 0, WOOD]) for (const b of [-WOOD, 0, WOOD]) {
    const x = t.x + a, y = t.y + b; if (x > -9 && x < WOOD + 9 && y > -9 && y < WOOD + 9) drawTree(g, t, x * PX, (WOOD - y) * PX, PX);
  }
  return (woodT = { c, PX, list });
}
// 上から見た木の絵を4種類、最初に1回だけ作って使い回す（影は別の1枚）
let treeImg = null;
function drawTree(g, t, px, py, k) {
  if (!treeImg) {
    const R = GC.rng(31), S = 128;
    const mk = (fn) => { const c = document.createElement('canvas'); c.width = c.height = S; fn(c.getContext('2d')); return c; };
    const dab = (c, x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(S / 2 + x, S / 2 + y, q, 0, 7); c.fill(); };
    treeImg = [0, 1, 2, 3].map(v => mk(c => {
      const hue = 112 + v * 7, lobes = 9 + v;
      for (let i = 0; i < lobes; i++) { const a = i / lobes * 6.283, d = 34 + R() * 8; dab(c, Math.cos(a) * d, Math.sin(a) * d, 15 + R() * 5, `hsl(${hue},45%,${17 + R() * 3}%)`); }
      dab(c, 0, 0, 42, `hsl(${hue},45%,19%)`);
      // 葉のかたまり：光の来る左上ほど明るい
      for (let i = 0; i < 110; i++) {
        const a = R() * 6.283, d = Math.sqrt(R()) * 48, x = Math.cos(a) * d, y = Math.sin(a) * d, li = (-x - y) / 68;
        dab(c, x, y, 4 + R() * 5, `hsla(${hue - 6 + R() * 12},${42 + R() * 12}%,${25 + li * 11 + R() * 6}%,.75)`);
      }
    }));
    treeImg.push(mk(c => { const q = c.createRadialGradient(64, 64, 30, 64, 64, 60); q.addColorStop(0, 'rgba(0,20,5,.45)'); q.addColorStop(1, 'rgba(0,20,5,0)'); c.fillStyle = q; c.fillRect(0, 0, S, S); }));
  }
  const s = t.r * k * 2.3, o = t.r * k * 0.4;
  g.drawImage(treeImg[4], px - s / 2 + o, py - s / 2 + o, s, s);
  g.drawImage(treeImg[t.v], px - s / 2, py - s / 2, s, s);
}
// なめらかなむら（0〜1）。草や水面の濃淡に使う
// 32×32 マスの繰り返し模様を最初に1回だけ作っておき、あとは引くだけ（毎ピクセル計算すると遅い）
let mottleT = null;
function mottle(x, y) {
  if (!mottleT) {
    const R = GC.rng(7), v = Array.from({ length: 1024 }, R), sm = (t) => t * t * (3 - 2 * t);
    mottleT = new Float32Array(65536);
    for (let b = 0; b < 256; b++) for (let a = 0; a < 256; a++) {
      const i = a >> 3, j = b >> 3, u = sm((a & 7) / 8), w = sm((b & 7) / 8), at = (m, n) => v[((n & 31) << 5) | (m & 31)];
      mottleT[(b << 8) | a] = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
    }
  }
  return mottleT[((Math.floor(y * 8) & 255) << 8) | (Math.floor(x * 8) & 255)];
}
// cut：OB の近くは塗らない（全体の絵の木を消さないため）
function paintArea(C, xa, ya, xb, yb, PX, cut) {
  const w = Math.ceil((xb - xa) * PX), h = Math.ceil((yb - ya) * PX);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h), d = img.data;
  // 判定は GC.surfAt と同じ順番。ふちからの距離（m）も使って、岸・砂の段差・影をつける
  const inRow = (e, y) => Math.abs(y - e.y) <= e.reach + 3 && e.x + e.reach + 3 > xa && e.x - e.reach - 3 < xb;
  const edge = (e, x, y) => (1 - GC.depth(e, x, y)) * Math.min(e.a, e.b); // 中が＋、外が−
  const deepest = (list, x, y) => { let m = -99; for (const e of list) m = Math.max(m, edge(e, x, y)); return m; };
  const mix = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; for (let n = 0; n < 3; n++) col[n] = a[n] + (b[n] - a[n]) * t; };
  const flat = (a) => { col[0] = a[0]; col[1] = a[1]; col[2] = a[2]; };
  const col = [0, 0, 0];
  const LX = -0.6, LY = 0.8; // 光は左上から
  for (let j = 0; j < h; j++) {
    const y = yb - (j + 0.5) / PX;
    const ws = C.waters.filter(e => inRow(e, y)), bs = C.bunkers.filter(e => inRow(e, y));
    const grRow = inRow(C.green, y), teeRow = y >= -2 && y <= 8;
    for (let i = 0; i < w; i++) {
      const x = xa + (i + 0.5) / PX, o = (j * w + i) * 4;
      const q = GC.near(C, x, y), off = q.off, qs = q.s;
      if (cut && off > C.obW - 4) continue;
      const nz = (((i * 73856093) ^ (j * 19349663)) >>> 0) % 1000 / 1000;
      const inn = off <= C.obW, wd = inn && ws.length ? deepest(ws, x, y) : -99, sd = inn && bs.length ? deepest(bs, x, y) : -99, gd = inn && grRow ? edge(C.green, x, y) : -99;
      let m = 1;
      if (off > C.obW) { flat(SURF_RGB.oob); m = 0.88 + mottle(x / 5, y / 5) * 0.16 + nz * 0.06; }
      else if (wd >= 0) {
        // 水：岸は浅くて明るく、中ほど深い色。岸ぎわに影、水面に細いさざ波
        mix([92, 158, 172], [24, 84, 134], wd / 5);
        const rip = mottle(x * 0.35 + y * 0.1, y * 1.5);
        m = 0.93 + mottle(x / 6, y / 6) * 0.12 + (rip > 0.8 ? (rip - 0.8) * 0.7 : 0);
        if (wd < 0.9 && deepest(ws, x + LX * 0.9, y + LY * 0.9) < 0) m *= 0.72;
      } else if (sd >= 0) {
        // 砂：光の来る側のふちは段差の影、反対側は明るい。まん中に向かって少しくぼむ
        mix([240, 224, 176], [222, 202, 150], sd / 3);
        m = 0.95 + nz * 0.06 + Math.sin((x * 0.8 + y * 0.5 + mottle(x / 3, y / 3) * 2) * 5) * 0.015;
        if (deepest(bs, x + LX * 0.8, y + LY * 0.8) < 0) m *= 0.74;
        else if (deepest(bs, x - LX * 0.6, y - LY * 0.6) < 0) m *= 1.06;
      } else {
        const stripe = Math.floor(qs / 8) % 2;
        if (gd >= 0) {
          // グリーン：傾きの向きで明るさを変える（光の方へ下る面は明るい）
          const sl = GC.slopeAt(C, x, y);
          flat(SURF_RGB.green);
          m = (Math.floor((x + y) / 3) % 2 ? 0.985 : 1.01) * (1 + (sl.x * LX + sl.y * LY) * 0.4);
        } else if (teeRow && Math.abs(x - C.tee.x) <= 4) flat(SURF_RGB.tee);
        else if (gd > -1.4) { flat(SURF_RGB.fairway); m = 0.9; } // グリーンのふち（カラー）
        else if (off <= C.fw(qs)) { flat(SURF_RGB.fairway); m = (stripe ? 0.94 : 1.01) + (mottle(x / 7, y / 7) - 0.5) * 0.06; }
        else { flat(SURF_RGB.rough); m = 0.86 + mottle(x / 4, y / 4) * 0.16 + nz * 0.09; }
        // 池の岸：土とぬれた草。バンカーのふち：伸びた草
        if (wd > -1.6) { const t = 1 + wd / 1.6; if (wd > -0.5) flat([128, 112, 74]); m *= 1 - t * 0.22; }
        else if (sd > -0.9) m *= 0.76 + nz * 0.08;
      }
      d[o] = col[0] * m; d[o + 1] = col[1] * m; d[o + 2] = col[2] * m; d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return { cv: c, xa, yb, PX };
}

// ===== 描画 =====
function resize() {
  if (!cv) return;
  DPR = Math.min(2, devicePixelRatio || 1);
  W = root.clientWidth; Hh = root.clientHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(Hh * DPR);
}
// カメラ：x,y＝画面の中心　vh＝画面の縦に見える長さ（m）　rot＝画面の上に来る向き　th＝回す角度
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function ballNow(i) {
  const p = M.players[i];
  if (anim && M.turn === i) { const k = Math.min(anim.pts.length / 3 - 1, anim.i) * 3; return { x: anim.pts[k], y: anim.pts[k + 1], z: anim.pts[k + 2] }; }
  return { x: p.ball.x, y: p.ball.y, z: 0 };
}
let camT = {};
function camTarget(base) { // base：スクロールの分を入れない
  const C = M.C, b = ballNow(M.turn);
  if (anim) {
    const ux = Math.cos(anim.rot), uy = Math.sin(anim.rot);
    return { x: b.x + ux * anim.vh * 0.12, y: b.y + uy * anim.vh * 0.12, vh: anim.vh, rot: anim.rot };
  }
  // 次にねらう場所（道の先かカップ）が画面の上に来るように回す
  if (camT.ball !== M.players[M.turn].ball) camT = { ball: M.players[M.turn].ball, t: GC.target(C, b) };
  const dx = camT.t.x - b.x, dy = camT.t.y - b.y, d = Math.hypot(dx, dy);
  const rot = d > 0.5 ? Math.atan2(dy, dx) : cam.rot;
  const ux = Math.cos(rot), uy = Math.sin(rot);
  // 3人以上はスコア欄が縦に長いので、カップが隠れないように少し引いて見る
  const vh = clamp(d * (M.players.length > 2 ? 1.75 : 1.5) + 22, 32, 270) * ZOOM[zoom];
  const off = Math.min(d / 2, vh * 0.28);
  const q = base ? { x: 0, y: 0 } : pan;
  return { x: b.x + ux * off + q.x, y: b.y + uy * off + q.y, vh, rot };
}
function snapCam() { resetPan(); cam = camTarget(); cam.th = Math.PI / 2 - cam.rot; }
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!opened) return;
  if (W !== root.clientWidth || Hh !== root.clientHeight) resize();
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!M || !M.C) { drawMenuBg(now); return; }
  stepAnim(dt);
  const t = camTarget();
  const k = 1 - Math.pow(0.03, dt);
  cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k; cam.vh += (t.vh - cam.vh) * k;
  cam.rot += angDiff(cam.rot, t.rot) * k;
  cam.th = Math.PI / 2 - cam.rot;
  turnWind();
  draw(now);
}
// 打球を進める。pts は 1/60 秒ごとの点
function stepAnim(dt) {
  lastStep = performance.now();
  if (!anim) return;
  anim.acc += dt * 60 * anim.speed;
  const adv = Math.floor(anim.acc); anim.acc -= adv; anim.i += adv;
  if (anim.hits.length && anim.i >= anim.hits[0]) { anim.hits = []; sfx.tree(); toast(tr('hitTree'), 1000); }
  if (anim.i >= anim.pts.length / 3 - 1) { anim.i = anim.pts.length / 3 - 1; finishShot(); }
}
// 画面が裏に回って描画が止まっても試合は進める（ルーム対戦で相手を待たせないため）
let lastStep = 0;
setInterval(() => {
  const now = performance.now();
  if (anim && now - lastStep > 300) stepAnim(Math.min(1, (now - lastStep) / 1000) * 2);
}, 250);
let menuC = null, menuImg = null;
function menuScene() { menuC = GC.makeHole(20261209, 8); menuImg = renderCourse(menuC); }
function drawMenuBg(now) {
  if (!menuC) menuScene();
  const t = (now / 1000 * 4) % menuC.n, i = Math.floor(t), f = t - i, mix = (T) => T[i] + (T[i + 1] - T[i]) * f;
  cam = { x: mix(menuC.X), y: mix(menuC.Y), vh: 120, rot: Math.PI / 2, th: 0 };
  drawCourse(menuC, menuImg);
  drawPin(menuC, now);
}
function w2s(x, y) {
  const dx = x - cam.x, dy = y - cam.y, c = Math.cos(cam.th), s = Math.sin(cam.th), k = Hh / cam.vh;
  return [W / 2 + (dx * c - dy * s) * k, Hh / 2 - (dx * s + dy * c) * k];
}
function paintNext(im) {
  const t = im.todo;
  if (!t.length) return;
  const d = (e) => Math.hypot(e.x - cam.x, e.y - cam.y);
  let b = 0;
  for (let i = 1; i < t.length; i++) if (d(t[i]) < d(t[b])) b = i;
  const e = t.splice(b, 1)[0], pic = e.make();
  if (e.last) im.green = pic; else im.near.push(pic);
}
function drawCourse(C, im) {
  ctx.fillStyle = '#25602a'; ctx.fillRect(0, 0, W, Hh);
  const k = Hh / cam.vh;
  ctx.save();
  ctx.translate(W / 2, Hh / 2); ctx.scale(k, -k); ctx.rotate(cam.th); ctx.translate(-cam.x, -cam.y);
  ctx.imageSmoothingEnabled = true;
  const rr = Math.hypot(W, Hh) / 2 / k;
  if (cam.x - rr < im.xa || cam.x + rr > im.xa + im.cv.width / im.PX || cam.y + rr > im.yb || cam.y - rr < im.yb - im.cv.height / im.PX) {
    const w = woods(); w.pat = w.pat || ctx.createPattern(w.c, 'repeat');
    ctx.save(); ctx.scale(1 / w.PX, -1 / w.PX); ctx.fillStyle = w.pat; ctx.fillRect((cam.x - rr) * w.PX, (-cam.y - rr) * w.PX, 2 * rr * w.PX, 2 * rr * w.PX); ctx.restore();
  }
  for (const m of k > im.PX * 1.2 ? [im, ...im.near, ...(im.green ? [im.green] : [])] : [im]) {
    // 画面に入らない細かい絵は飛ばす
    if (m !== im) { const hw = m.cv.width / m.PX / 2, hh = m.cv.height / m.PX / 2; if (Math.hypot(m.xa + hw - cam.x, m.yb - hh - cam.y) > Math.hypot(hw, hh) + Math.hypot(W, Hh) / 2 / k) continue; }
    ctx.save();
    ctx.translate(m.xa, m.yb); ctx.scale(1 / m.PX, -1 / m.PX);
    ctx.drawImage(m.cv, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
function drawPin(C, now) {
  const k = Hh / cam.vh;
  const [cx, cy] = w2s(C.cup.x, C.cup.y);
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(3.5, 0.45 * k), 0, 7); ctx.fill();
  // 旗（画面の上に向かって立てる）
  const pole = 38;
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 14, cy - 6); ctx.stroke();
  ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - pole); ctx.stroke();
  const wave = Math.sin(now / 250) * 2;
  ctx.fillStyle = '#e8372c';
  ctx.beginPath(); ctx.moveTo(cx, cy - pole); ctx.quadraticCurveTo(cx + 9, cy - pole + 3 + wave, cx + 18, cy - pole + 6); ctx.lineTo(cx, cy - pole + 12); ctx.fill();
}
// グリーンの傾き：色と等高線。下る向きは「高」「低」の文字で示す（グリーンの近くにいるときだけ）
let ends = { key: '' };
function drawSlope(C) {
  const k = Hh / cam.vh, b = ballNow(M.turn);
  if (Math.hypot(b.x - C.green.x, b.y - C.green.y) > C.greenR + 14 || k < 7) return;
  const L = slopeLayer(C);
  ctx.save(); ctx.translate(W / 2, Hh / 2); ctx.scale(k, -k); ctx.rotate(cam.th); ctx.translate(C.green.x - cam.x, C.green.y - cam.y); ctx.scale(1, -1);
  ctx.drawImage(L.cv, -L.half, -L.half, L.half * 2, L.half * 2);
  ctx.restore();
  if (M.phase !== 'aim') return;
  // 画面に見えていて、まわりの表示・ボール・旗とかぶらない所に「高」「低」と書く
  const t = camTarget(true), key = [C.seed, b.x, b.y, t.x, t.y, t.vh, t.rot, W, Hh].join();
  if (ends.key !== key) {
    const keep = cam; cam = t; cam.th = Math.PI / 2 - cam.rot; // カメラが止まったときの位置で決める
    const [bx, by] = w2s(b.x, b.y), [cx, cy] = w2s(C.cup.x, C.cup.y);
    ends = { key, list: slopeEnds(C, (x, y) => {
      const [px, py] = w2s(x, y);
      return px > 34 && px < W - 34 && py > 135 && py < Hh - 190 && Math.hypot(px - bx, py - by) > 60 && !(Math.abs(px - cx) < 40 && py - cy > -65 && py - cy < 32);
    }) };
    cam = keep;
  }
  for (const e of ends.list) { const [px, py] = w2s(e.x, e.y); slopeWord(ctx, tr(e.w), px, py + 7, 20); }
}
function draw(now) {
  const C = M.C, k = Hh / cam.vh;
  paintNext(M.img);
  drawCourse(C, M.img);
  drawSlope(C);
  // ラフの木。ボールのすぐそばの木は透かす
  const me = ballNow(M.turn);
  for (const t of C.trees) {
    if (!t.in) continue;
    const [x, y] = w2s(t.x, t.y), q = t.r * k * 1.7;
    if (x < -q || x > W + q || y < -q || y > Hh + q) continue;
    ctx.globalAlpha = Math.hypot(me.x - t.x, me.y - t.y) < t.r + 1.5 ? 0.45 : 1;
    drawTree(ctx, t, x, y, k);
  }
  ctx.globalAlpha = 1;
  drawPin(C, now);
  // 打つ前のねらい：落ちる場所までの線と印
  if (M.phase === 'aim' && isMyInput()) {
    const p = cur(), a = M.aim[M.turn];
    const pv = GC.preview(C, p.ball, myShot(a));
    const [bx, by] = w2s(p.ball.x, p.ball.y), [ex, ey] = w2s(pv.x, pv.y);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by);
    if (pv.path) for (let i = 2; i < pv.path.length; i += 2) ctx.lineTo(...w2s(pv.path[i], pv.path[i + 1]));
    else ctx.lineTo(ex, ey);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = COLORS[M.turn]; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(7, 2 * k), 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex - 5, ey); ctx.lineTo(ex + 5, ey); ctx.moveTo(ex, ey - 5); ctx.lineTo(ex, ey + 5); ctx.stroke();
    // 強さのゲージ
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(bx - 26, by + 14, 52, 6);
    ctx.fillStyle = a.pow > 0.9 ? '#e8372c' : '#ffd23f'; ctx.fillRect(bx - 26, by + 14, 52 * a.pow, 6);
  }
  // 飛んでいる軌跡（地面の影の線）
  if (anim) {
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (let i = Math.max(0, anim.i - 120); i < anim.i; i += 4) {
      const [x, y] = w2s(anim.pts[i * 3], anim.pts[i * 3 + 1]);
      ctx.beginPath(); ctx.arc(x, y - anim.pts[i * 3 + 2] * k * 0.5, 1.6, 0, 7); ctx.fill();
    }
  }
  // ボール（高さのぶん上にずらして大きく、地面に影）
  M.players.forEach((p, i) => {
    if (p.done && !(anim && M.turn === i)) return;
    const b = ballNow(i);
    // 同じ場所に重なったボールは横に並べる
    const near = (q, px) => !q.done && Math.hypot(q.ball.x - p.ball.x, q.ball.y - p.ball.y) * k < px;
    const same = anim ? [i] : M.players.map((q, j) => j).filter(j => j === i || near(M.players[j], 10));
    const off = (same.indexOf(i) - (same.length - 1) / 2) * 12;
    const [gx, gy] = w2s(b.x, b.y);
    const X = gx + off, Y = gy - b.z * k * 0.5, r = 5 + Math.min(6, b.z * 0.25);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(gx + off + 1.5, gy + 1.5, 5, 3.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = COLORS[i]; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill(); ctx.stroke();
    if (anim && M.turn === i) return;
    ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'center';
    const nm = p.name.length > 8 ? p.name.slice(0, 8) + '…' : p.name;
    const tw = ctx.measureText(nm).width + 10;
    // 近くにいる人の名前は縦にずらす（打つ人が一番上）
    const pri = (j) => (j === M.turn ? -1 : j);
    const slot = M.players.filter((q, j) => j !== i && !(anim && j === M.turn) && pri(j) < pri(i) && near(q, 80)).length;
    const ty = Y + 24 + slot * 16 + (M.phase === 'aim' ? 10 : 0);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(X - tw / 2, ty - 12, tw, 16);
    ctx.fillStyle = COLORS[i]; ctx.fillText(nm, X, ty);
  });
}

// ===== 効果音（WebAudio で合成） =====
const sfx = (() => {
  let ac = null;
  const unlock = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); };
  const tone = (f, d, type = 'sine', v = 0.2, f2) => {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  };
  const noise = (d, v, freq) => {
    if (!ac) return;
    const t = ac.currentTime, n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = v;
    s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t);
  };
  return {
    unlock,
    hit: (club) => { if (club === 'putter') tone(900, 0.06, 'triangle', 0.15); else { noise(0.08, 0.6, 2500); tone(1400, 0.05, 'square', 0.05); } },
    tree: () => { noise(0.18, 0.5, 1400); tone(240, 0.08, 'triangle', 0.15); },
    land: () => noise(0.1, 0.25, 400),
    cup: () => { tone(660, 0.12, 'sine', 0.2); setTimeout(() => tone(990, 0.25, 'sine', 0.2), 120); },
    splash: () => noise(0.5, 0.5, 900),
    buzz: () => tone(160, 0.35, 'sawtooth', 0.08),
    fanfare: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.18), i * 130)),
  };
})();

// ===== ルーム対戦（PeerJS：合言葉から部屋の番号を作り、先に来た人がホスト） =====
// 2〜4人。ゲストはホストとだけつながり、ホストがほかのゲストへ中継する（全員に同じ順番で届く）
// guests（ホスト用）＝[{ c：接続, name, idx：試合での番号 }]　conn（ゲスト用）＝ホストとの接続
// members＝部屋にいる人の名前（空ならプレイヤー番号で表示）　me＝自分の番号
const Net = { peer: null, conn: null, guests: [], members: [], me: 0, host: false, open: false, timer: 0, gen: 0 };
function loadPeer() {
  return new Promise((res, rej) => {
    if (window.Peer) return res();
    const s = document.createElement('script');
    s.src = PEER_URL; s.onload = () => res(); s.onerror = () => rej(new Error('load'));
    document.head.appendChild(s);
  });
}
function roomMsg(text, err) { const el = $('gfRoomMsg'); el.textContent = text; el.classList.toggle('err', !!err); }
async function enterRoom() {
  const word = $('gfPass').value.trim();
  if (!word) { $('gfPass').focus(); $('gfPass').placeholder = tr('needPass'); return; }
  store.set('golf.pass', word);
  store.set('golf.name', $('gfName').value.trim().slice(0, 12));
  sfx.unlock();
  leaveRoom();
  show('gfRoom');
  roomMsg(tr('connecting'));
  const gen = ++Net.gen;
  try { await loadPeer(); } catch (e) { roomMsg(tr('loadFail'), true); return; }
  if (gen !== Net.gen) return;
  const norm = word.normalize('NFKC').toLowerCase();
  const id = ROOM_PREFIX + GC.hashStr(norm).toString(16) + GC.hashStr(norm, 0x1234567).toString(16);
  Net.roomId = id;
  const p = new Peer(id);
  Net.peer = p;
  p.on('open', () => { if (gen !== Net.gen) return; Net.host = true; syncRoom(); });
  p.on('connection', (c) => {
    if (gen !== Net.gen) return;
    bindGuest(c, gen);
  });
  p.on('error', (e) => {
    if (gen !== Net.gen) return;
    if (e.type === 'unavailable-id' && !Net.host) { p.destroy(); joinAsGuest(id, gen); }
    else if (!M) roomMsg(tr('netFail', { e: e.type }), true);
  });
}
function joinAsGuest(id, gen) {
  Net.host = false;
  const p = new Peer();
  Net.peer = p;
  p.on('open', () => {
    if (gen !== Net.gen) return;
    bindHost(p.connect(id, { reliable: true }), gen);
    Net.timer = setTimeout(() => { if (gen === Net.gen && !Net.open) roomMsg(tr('netFail', { e: 'timeout' }), true); }, 12000);
  });
  p.on('error', (e) => { if (gen === Net.gen && !M) roomMsg(tr('netFail', { e: e.type }), true); });
}
// ホスト側：来た人を受け入れる
function bindGuest(c, gen) {
  let g = null;
  const lost = () => { if (gen === Net.gen && g && Net.guests.includes(g)) guestLeft(g); };
  c.on('data', (d) => {
    if (gen !== Net.gen || !d || typeof d !== 'object') return;
    if (d.t === 'hi' && !g) {
      const no = M ? 'playing' : Net.guests.length >= MAX_PLAYERS - 1 ? 'full' : '';
      if (no) { c.send({ t: no }); setTimeout(() => c.close(), 800); return; }
      g = { c, name: cleanName(d.name), idx: -1 };
      Net.guests.push(g);
      syncRoom();
    } else if (g && Net.guests.includes(g)) {
      if (d.t === 'bye') lost(); else onGuest(g, d);
    }
  });
  c.on('close', lost);
  c.on('error', lost);
}
// ゲスト側：ホストにつなぐ
function bindHost(c, gen) {
  Net.conn = c;
  c.on('open', () => {
    if (gen !== Net.gen) return;
    Net.open = true; clearTimeout(Net.timer);
    c.send({ t: 'hi', v: 2, name: myRawName() });
  });
  const lost = () => { if (gen === Net.gen && Net.conn === c) roomLost(); };
  c.on('data', (d) => {
    if (gen !== Net.gen || !d || typeof d !== 'object') return;
    if (d.t === 'bye') lost(); else onHost(d);
  });
  c.on('close', lost);
  c.on('error', lost);
}
const cleanName = (v) => String(v || '').trim().slice(0, 12);
const memberName = (i) => (i === Net.me ? myName() : Net.members[i] || tr('pN', { i: i + 1 }));
function sendTo(c, m) { try { c.send(m); } catch (e) {} }
// ホストは全員へ（except を除く）、ゲストはホストへ
Net.send = (m, except) => {
  if (Net.host) Net.guests.forEach(g => { if (g !== except) sendTo(g.c, m); });
  else if (Net.conn && Net.open) sendTo(Net.conn, m);
};
// 待合室：いまいる人を全員に知らせる（ホスト）
function syncRoom() {
  Net.members = [myRawName(), ...Net.guests.map(g => g.name)];
  Net.me = 0;
  Net.guests.forEach((g, k) => sendTo(g.c, { t: 'room', names: Net.members, you: k + 1 }));
  paintMembers();
}
function paintMembers() {
  if (!Net.members.length) { $('gfMembers').innerHTML = ''; $('gfRoomStart').hidden = true; return; }
  $('gfMembers').innerHTML = Net.members.map((n, i) => `<li>${dot(i)}${esc(memberName(i))}${i === Net.me && myRawName() ? ` <small>(${esc(tr('you'))})</small>` : ''}</li>`).join('');
  const ready = Net.host && Net.guests.length > 0;
  $('gfRoomStart').hidden = !ready;
  roomMsg(ready ? tr('hostReady', { k: Net.members.length }) : Net.host ? tr('hostWait') : tr('guestWait', { n: memberName(0) }));
}
// 部屋がなくなった（ホストが抜けた／自分以外みんな抜けた）
function roomLost() {
  if (M && M.mode === 'room' && (M.phase === 'matchEnd' || (M.hi === M.holes.length - 1 && M.players.every(p => p.done)))) {
    M.closed = true; leaveRoom(true); paintAgain(); return; // 結果は見られるように残す
  }
  if (M && M.mode === 'room') { clearTimers(); anim = null; drag = null; M = null; showMenu(); }
  leaveRoom(true);
  show('gfRoom'); roomMsg(tr('lost'), true);
}
// だれかが抜けた。残りの人で続ける（抜けた人の番が来たら、そのホールはギブアップの打数で終わりにする）
function guestLeft(g) {
  Net.guests = Net.guests.filter(x => x !== g);
  try { g.c.close(); } catch (e) {}
  if (!M || M.mode !== 'room') { syncRoom(); return; }
  if (!Net.guests.length) { roomLost(); return; }
  Net.send({ t: 'left', i: g.idx });
  playerLeft(g.idx);
  maybeRematch();
}
function playerLeft(i) {
  const p = M && M.players[i];
  if (!p || p.gone) return;
  p.gone = true;
  toast(tr('left', { n: p.name }), 1800);
  paintAgain();
  pumpNet();
}
function leaveRoom(keepMsg) {
  Net.send({ t: 'bye' });
  Net.gen++;
  clearTimeout(Net.timer);
  const p = Net.peer;
  // すぐ切ると「抜けます」が届かないことがあるので、少し待ってから切る
  if (p) setTimeout(() => { try { p.destroy(); } catch (e) {} }, 300);
  Net.peer = null; Net.conn = null; Net.guests = []; Net.members = []; Net.me = 0; Net.open = false; Net.host = false;
  if (built && !keepMsg) roomMsg('');
  if (built) paintMembers();
}
const num = (v) => typeof v === 'number' && isFinite(v);
const isShot = (d) => num(d.ang) && num(d.pow) && num(d.cv) && num(d.ex) && num(d.ey) && Object.hasOwn(GC.CLUBS, d.club) && ['rest', 'holed', 'water', 'oob'].includes(d.st);
// ホストに届いたもの（送った人の番号はホストがつけ直して、ほかの人へ中継）
function onGuest(g, d) {
  if (!M || M.mode !== 'room') return;
  if (d.t === 'shot' && isShot(d)) {
    const m = { t: 'shot', i: g.idx, club: d.club, ang: d.ang, pow: d.pow, cv: d.cv, ex: d.ex, ey: d.ey, st: d.st };
    Net.send(m, g);
    netQueue.push(m); pumpNet();
  } else if (d.t === 'again') {
    Net.send({ t: 'again', i: g.idx }, g);
    M.again[g.idx] = true;
    paintAgain(g.idx);
    maybeRematch();
  }
}
// ゲストに届いたもの
function onHost(d) {
  if (d.t === 'full' || d.t === 'playing') { leaveRoom(true); roomMsg(tr(d.t), true); return; }
  const okNames = Array.isArray(d.names) && d.names.length >= 2 && d.names.length <= MAX_PLAYERS && Number.isInteger(d.you) && d.you > 0 && d.you < d.names.length;
  if ((d.t === 'room' || d.t === 'start') && okNames) {
    Net.members = d.names.map(cleanName); Net.me = d.you;
    if (d.t === 'room') { if (!M) paintMembers(); }
    else if (num(d.seed) && [3, 6, 9].includes(d.holes)) startRoomMatch(d.seed >>> 0, d.holes);
    return;
  }
  if (!M || M.mode !== 'room' || !Number.isInteger(d.i) || !M.players[d.i] || d.i === Net.me) return;
  if (d.t === 'left') playerLeft(d.i);
  else if (d.t === 'again') { M.again[d.i] = true; paintAgain(d.i); }
  else if (d.t === 'shot' && isShot(d)) { netQueue.push(d); pumpNet(); }
}
// 相手の打球は、こちらが「相手の番を待っている」ときにだけ再生する（ずれ防止）
function pumpNet() {
  if (!M || M.phase !== 'wait') return;
  const p = cur();
  while (netQueue.length && netQueue[0].i !== M.turn) {
    if (p.gone) break; // 抜けた人を飛ばしたあとの打球なので、残しておく
    netQueue.shift();
  }
  if (!netQueue.length || netQueue[0].i !== M.turn) {
    if (p.gone) { p.done = true; p.quit = true; p.strokes = maxStrokes(); advance(300); }
    return;
  }
  const d = netQueue.shift();
  const from = { x: p.ball.x, y: p.ball.y };
  const sh = { club: d.club, ang: d.ang, pow: d.pow, cv: d.cv };
  const r = GC.simulate(M.C, from, sh, M.C.wind, true);
  // 計算の細かな差で結果がずれないよう、止まった場所は打った側の結果に合わせる
  if (Math.abs(r.x - d.ex) > 0.01 || Math.abs(r.y - d.ey) > 0.01 || r.st !== d.st) {
    r.x = d.ex; r.y = d.ey; r.st = d.st;
    r.pts.push(r.x, r.y, 0);
  }
  M.club = d.club; M.aim[M.turn] = { ang: d.ang, pow: d.pow };
  play(from, sh, r);
}
function hostStart() {
  if (!Net.host || !Net.guests.length) return;
  store.set('golf.name', myRawName());
  const seed = (Math.random() * 4294967296) >>> 0;
  Net.members = [myRawName(), ...Net.guests.map(g => g.name)];
  Net.guests.forEach((g, k) => { g.idx = k + 1; sendTo(g.c, { t: 'start', seed, holes: opts.holes, names: Net.members, you: k + 1 }); });
  startRoomMatch(seed, opts.holes);
}
function startRoomMatch(seed, holes) {
  startMatch('room', seed, holes, Net.members.map((n, i) => ({ name: memberName(i), kind: i === Net.me ? 'me' : 'net' })));
}
// 残っている全員が「もう一度」を押したら、ホストが次の試合を始める
function maybeRematch() {
  if (M && Net.host && M.phase === 'matchEnd' && M.players.every((p, i) => p.gone || M.again[i])) hostStart();
}

// ===== 開く・閉じる（index.html のページ切り替えから呼ばれる） =====
window.Golf = {
  get _state() { return M; }, // 確認用
  open() {
    build();
    opened = true;
    resize();
    if (!M) showMenu();
    if (!raf) raf = requestAnimationFrame(frame);
  },
  close() {
    opened = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (M && M.mode !== 'room') return; // 1人・2人用の試合は戻ってきたら続きから
    clearTimers(); anim = null; M = null; resetPan(); leaveRoom();
    if (built) showMenu();
  },
};
})();
