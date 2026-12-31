/*! 지온사주 v47 · 정밀 만세력 엔진 v8.0 이식판 (2026-12-31)
 *  원본: wjdgh40200/jiondang-saju · manseryeok.html v8.0 (커밋 fc39ad9 · sha256 7ff0a605…)
 *  MR 블록은 manseryeok.html 1765~2465줄을 한 글자도 바꾸지 않고 옮긴 것.
 *  pay.html · index.html 이 이 파일을 먼저 읽고, V8Engine.apply() 로 명식·대운·천을귀인·
 *  12신살·합충형파해·격국·용신을 만세력 v8.0 과 같은 값으로 덮어쓴다.
 *  (manseryeok.html · manseryeok-pro.html 은 이 파일을 쓰지 않는다 — 원본 그대로.)
 */
var MR = (function(){
  "use strict";

  var STEM_H = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"];
  var STEM_K = ["갑","을","병","정","무","기","경","신","임","계"];
  var BR_H   = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
  var BR_K   = ["자","축","인","묘","진","사","오","미","신","유","술","해"];
  var ANIMAL = ["쥐","소","호랑이","토끼","용","뱀","말","양","원숭이","닭","개","돼지"];
  var EL_H   = ["木","火","土","金","水"];
  var EL_K   = ["목","화","토","금","수"];
  var STEM_EL = [0,0,1,1,2,2,3,3,4,4];
  var BR_EL   = [4,2,0,0,2,1,1,2,3,3,2,4];
  var YIN = [0,1,0,1,0,1,0,1,0,1];      /* 1 = 음간 */

  /* 지장간: [초기, 중기, 정기] (천간 인덱스, null = 없음) */
  var JJG = [
    [8, null, 9],    /* 子 壬10·癸20 (초기 壬 · 정기 癸) */
    [9,7,5],         /* 丑 癸辛己 */
    [4,2,0],         /* 寅 戊丙甲 */
    [0,null,1],      /* 卯 甲·乙 */
    [1,9,4],         /* 辰 乙癸戊 */
    [4,6,2],         /* 巳 戊庚丙 */
    [2,5,3],         /* 午 丙己丁 */
    [3,1,5],         /* 未 丁乙己 */
    [4,8,6],         /* 申 戊壬庚 */
    [6,null,7],      /* 酉 庚·辛 */
    [7,3,4],         /* 戌 辛亥? 丁戊 */
    [4,0,8]          /* 亥 戊甲壬 */
  ];
  /* 戌 지장간 정정: 辛(초기) 丁(중기) 戊(정기) */
  JJG[10] = [7,3,4];

  var JJG_ROLE = ["초기","중기","정기"];

  var SIPSUNG = ["비견","겁재","식신","상관","편재","정재","편관","정관","편인","정인"];
  var SIPSUNG_GROUP = ["비겁","식겁","식상","식상","재성","재성","관성","관성","인성","인성"];
  var GROUP_OF = {비견:"비겁",겁재:"비겁",식신:"식상",상관:"식상",편재:"재성",정재:"재성",편관:"관성",정관:"관성",편인:"인성",정인:"인성"};
  var GROUPS = ["비겁","식상","재성","관성","인성"];

  /* 12운성: 순서 */
  var UNSUNG = ["장생","목욕","관대","건록","제왕","쇠","병","사","묘","절","태","양"];
  var UNSUNG_H = ["長生","沐浴","冠帶","建祿","帝旺","衰","病","死","墓","絶","胎","養"];
  /* 양간(甲丙戊庚壬) 장생지: 亥(11) 寅(2) 寅(2) 巳(5) 申(8) / 음간(乙丁己辛癸) 장생지: 午(6) 酉(9) 酉(9) 子(0) 卯(3) */
  var UNSUNG_START = [11,6,2,9,2,9,5,0,8,3];

  /* 납음오행 30 (60갑자 순 2개씩) */
  var NABEUM_H = ["海中金","爐中火","大林木","路傍土","劍鋒金","山頭火","澗下水","城頭土","白蠟金","楊柳木",
                  "泉中水","屋上土","霹靂火","松柏木","長流水","沙中金","山下火","平地木","壁上土","金箔金",
                  "覆燈火","天河水","大驛土","釵釧金","桑柘木","大溪水","沙中土","天上火","石榴木","大海水"];
  var NABEUM_K = ["해중금","노중화","대림목","노방토","검봉금","산두화","간하수","성두토","백랍금","양류목",
                  "천중수","옥상토","벽력화","송백목","장류수","사중금","산하화","평지목","벽상토","금박금",
                  "복등화","천하수","대역토","차전금","상자목","대계수","사중토","천상화","석류목","대해수"];

  /* 12신살 (겁살부터) */
  var SINSAL12 = ["겁살","재살","천살","지살","년살","월살","망신살","장성살","반안살","역마살","육해살","화개살"];

  /* 서머타임 (한국, 1948~1960 · 1987~1988) — [시작, 끝] KST 벽시계 */
  var DST = [
    ["1948-06-01 00:00","1948-09-13 00:00"],
    ["1949-04-03 00:00","1949-09-11 00:00"],
    ["1950-04-01 00:00","1950-09-10 00:00"],
    ["1951-05-06 00:00","1951-09-09 00:00"],
    ["1955-05-05 00:00","1955-09-09 00:00"],
    ["1956-05-20 00:00","1956-09-30 00:00"],
    ["1957-05-05 00:00","1957-09-22 00:00"],
    ["1958-05-04 00:00","1958-09-21 00:00"],
    ["1959-05-03 00:00","1959-09-20 00:00"],
    ["1960-05-01 00:00","1960-09-18 00:00"],
    ["1987-05-10 02:00","1987-10-11 03:00"],
    ["1988-05-08 02:00","1988-10-09 03:00"]
  ];

  /* 출생 지역별 진태양시(동경시) 보정 — 표준시 기준 동경 135°, 실제 태양 기준 127.5°
     보정 분 = (지역 경도 - 135) × 4분/°. 기본값은 보정 없음(0분). */
  var REGIONS = [
    {k:"none",    n:"보정 없음 (0분)",          off:0,   sub:"시계 시각 그대로"},
    {k:"korea",   n:"한국 표준 동경시 (-30분)",  off:-30, sub:"동경 135° 기준"},
    {k:"seoul",   n:"서울 (-32분)",              off:-32, sub:"경도 126.98°"},
    {k:"incheon", n:"인천 (-33분)",              off:-33, sub:"경도 126.7°"},
    {k:"daejeon", n:"대전 (-30분)",              off:-30, sub:"경도 127.4°"},
    {k:"daegu",   n:"대구 (-26분)",              off:-26, sub:"경도 128.6°"},
    {k:"busan",   n:"부산 (-24분)",              off:-24, sub:"경도 129.1°"},
    {k:"gwangju", n:"광주 (-33분)",              off:-33, sub:"경도 126.9°"},
    {k:"ulsan",   n:"울산 (-23분)",              off:-23, sub:"경도 129.3°"},
    {k:"jeju",    n:"제주 (-34분)",              off:-34, sub:"경도 126.5°"}
  ];

  /* 24절기 중 12절 (월을 여는 절입) — 연도별 12개, 1월 소한부터 12월 대설 순
     각 값은 그 해 1월 1일 00:00(KST)부터의 분을 base36 4자리로 저장 */
  var TERM_STR = "05p412gs1zjm2x4t3vav4tyr5swa6rsf7qch8odd9ltgaisk05yt12qg1ztb2xek3vkr4u8p5t686s2a7qma8on79m3aaj2h068r130e20382xoe3vuf4ui85tfn6sbm7qvn8owl9mcuajc506ik13a720cz2xy23w424urv5tpd6slg7r5i8p6i9mmpajlz06sd13k020ms2y7v3wdv4v1p5tz86svc7rfe8pgc9mwhajvp05y312ps1zsm2xdr3vjq4u7i5t4w6s0x7qky8olw9m22aj1b067p12zg202c2xnj3vtl4uhd5tes6sas7qus8ovr9mbzajb906hn139b20c32xx73w364uqx5tob6skc7r4e8p5f9mloajkz06rd13iz20lq2y6s3wcq4v0j5ty06su37re48pf39mvaajuk05wx12ok1zrd2xci3vij4u6e5t3w6rzz7qjz8okv9m11aj0b066q12yf20192xmb3vs84ufx5td96s997qta8ou99mahaj9t06g9137y20ar2xvt3w1o4upe5tmt6six7r318p439mkbajjk06pv13hh20k92y5c3wbb4uz45twl6ssp7rcu8pdv9mu3ajtb05vm12n71zpx2xb03vgz4u4q5t236ry47qi78oj89lziaiyt065712wt1zzk2xkm3vqk4uec5tbr6s7t7qrx8osz9m9baj8p06f4136p209c2xu93w034uns5tl86shc7r1h8p2l9miyajic06os13ge20j12y3y3w9q4uxe5tuu6sqz7rb58pc89msiajru05u912ly1zop2x9q3vfm4u3b5t0q6rwu7qh08oi29lydaixp064412vt1zyl2xjl3vpe4ucz5ta86s687qqc8org9m7vaj7a06dr135f20862xt53vyy4uml5tjx6sfy7r048p199mhoajh206nh13f220hr2y2r3w8n4uwf5ttv6spy7ra38pb59mrhajqu05ta12kw1znl2x8l3veg4u265szj6rvk7qfm8ogn9lwxaiwb062t12ui1zxa2xia3vo54ubv5t9a6s5d7qpi8oql9m6xaj6b06cq134c20702xry3vxq4ulf5tiu6sf17qz98p0f9mgsajg406mh13e220go2y1l3w7e4uv25tsi6soo7r8y8pa49mqhajpt05s512jp1zmc2x7b3vd64u0x5syd6ruj7qes8ofz9lweaivs062612tq1zwc2xh63vmw4uai5t7u6s3w7qo48opd9m5waj5f06bx133i20622xqu3vwh4uk15the6sdk7qxu8oz39mflajf206lj13d420fp2y0j3w684utt5tr86sng7r7q8p8y9mpeajot05ra12ix1zlk2x6f3vc44tzn5sww6rsx7qd48oeb9luraiu8060q12sf1zv52xg13vlr4u9a5t6k6s2l7qmt8oo29m4kaj4306ak1325204q2xpk3vva4uiu5tg66sc97qwh8oxr9meaajds06k913bt20ed2xz63w4v4usg5tps6slw7r638p7a9mnqajn605pn12h91zjv2x4r3vai4ty65svk6rrq7qby8od49ltjaisz05zg12r41ztq2xek3vk74u7q5t516s147qlc8oml9m33aj2k0692130p203a2xo23vto4uh65tei6sao7qv08owc9mcuajc906in13a520cp2xxj3w394uqv5toa6skj7r4x8p689mmrajm605ok12g11zik2x3d3v934twn5sty6rq27qac8obn9ls7airq05y712pr1zsa2xd13vin4u675t3k6rzp7qk08old9m20aj1m068412zm20222xmp3vs94ufs5td76s9g7qtu8ov99mbwajbh06i0139j20c02xwn3w244upk5tmw6sj47r3h8p4u9mlfajky05ng12f21zhm2x2d3v7y4tvf5ssr6roy7q9c8oaq9lrcaiqw05xe12p01zrl2xcc3vhv4u595t2g6ryi7qiu8oka9m0zaj0n067712ys201b2xlz3vrh4uev5tc36s877qsj8otz9manaja906gr138b20as2xvi3w144uon5tm06si77r2k8p3x9mkjajk405mm12e71zgq2x1g3v714tui5srr6rnt7q828o9d9lpyaipk05w412ns1zqd2xb33vgm4u415t1b6rxg7qhs8oj59lzraizc065u12xe1zzw2xkk3vq34udj5taw6s757qrl8ot19m9oaj9806fo1376209m2xu93vzs4un95tkk6sgq7r158p2k9mj6ajiq05l512cn1zf32wzs3v5d4tsv5sq86rmf7q6u8o8b9lp0aiol05v312ml1zoz2x9k3vf14u2f5szp6rvv7qga8ohs9lykaiya064u12wd1zyr2xj93vol4ubx5t966s5e7qpu8orc9m83aj7q06ea135t20872xsr3vy64ulk5tix6sf77qzq8p189mhyajhj05k212bm1ze22wyp3v444trg5son6rkr7q558o6m9lndain105tl12l71zno2x8b3vdq4u115sy76rub7qeq8og99lx3aiws063c12uu1zx72xhr3vn64uak5t7u6s427qok8oq49m6xaj6n06d6134o20702xrj3vwy4ukc5thm6sds7qy78ozo9mgeajg205im12a71zcm2wx73v2m4tq15snc6rjk7q408o5i9lm8ailw05sg12k11zmh2x703vcd4tzo5swy6rt57qdn8of79lw0aivq062a12tu1zw92xgr3vm34u9c5t6k6s2s7qnc8ooy9m5qaj5d06bu133b205o2xq83vvn4uj15tgd6sco7qx98oyx9mfqajfe05hu129a1zbn2ww63v1l4toy5sm76ric7q2t8o4f9llaail205rn12j51zlh2x5y3vba4tyj5svr6rry7qcf8oe29luzaiut061e12sw1zv52xfj3vks4u835t5e6s1q7qmc8oo09m4waj4p06ba132t20542xpi3vur4ui05tf86sbg7qw08oxm9mefaje505gq128a1zap2wv73v0i4tnq5sky6rh57q1o8o3b9lk6aijx05qi12i21zkf2x4x3va74txe5suj6rqp7qb88ocx9ltvaitq060c12rv1zu62xel3vju4u705t456s0b7qku8omh9m3daj35069q1317203i2xnx3vt84ugj5tdu6sa37quo8owa9md5ajcw05fh126z1z9b2wtr3uz24tmc5sjk6rfq7q078o1t9linaiif05p212gm1ziy2x3e3v8m4tvs5ssz6rp67q9q8obe9lsaais105yl12q11zsb2xco3vhw4u555t2f6rys7qji8olb9m29aj20068i12zw20242xmh3vrp4uey5tc76s8h7qt38ouu9mbrajbj05e1125g1z7p2ws23uxa4tkj5shs6re17pyn8o0f9lhgaiha05nw12fc1zhj2x1t3v6y4tu45srb6rnl7q898oa39lr6air505xt12pb1zri2xbq3vgr4u3u5t106rx97qhx8ojq9m0raj0m067912yr20102xla3vqe4udj5tar6s727qrs8otm9mamajah05d3124l1z6w2wra3uwg4tjk5sgo6rcu7pxg8nz89lgaaig705mv12ef1zgq2x133v694ttb5sqd6rmi7q728o8v9lpyaipw05wj12o01zq82xai3vfn4u2t5t016rwb7qh08oiu9lzxaizu066h12xx20042xkf3vpl4ucs5ta06s697qqu8osj9m9iaj9d05c1123j1z5t2wq53uvb4tih5sfo6rbx7pwj8nya9lf8aif305lq12d91zfj2wzt3v4w4ts05sp76rli7q688o829lp4aip005vn12n41zpb2x9k3ven4u1q5syv6rv67qfw8ohr9lysaiym065512wj1zyp2xiy3vo34ub95t8h6s4u7qpm8orj9m8laj8g05az122c1z4g2woq3utv4th05se76rag7pv58nx19le5aie405ks12c81zec2wyi3v3j4tqk5snp6rjy7q4n8o6j9lnpainp05ud12ls1znu2x7w3vcu4tzv5sx36rth7qec8ogc9lxiaixg064312vj1zxn2xhr3vmq4u9r5t6x6s387qo08opw9m71aj6y059m12131z3a2wni3usi4tfh5sck6r8s7pti8nvf9lclaicl05j912aq1zcv2wx13v204toy5sm16ria7q328o529lmbaime05t412kk1zmo2x6t3vbr4tyq5svt6rs17qcr8oep9lvwaivw062k12u01zw42xg93vl94u8a5t5g6s1s7qmi8oof9m5laj5k058811zp1z1u2wm13ur24te35sb86r7i7ps88nu49lb9aiba05i0129j1zbq2wvw3v0u4tnt5skw6rh47q1v8o3t9ll0aikz05rm12j11zl42x583va64tx75sud6rqs7qbp8odr9luzaiuy061j12sw1zuy2xf23vk24u755t4c6s0p7qli8onj9m4qaj4q057c11yq1z0s2wkw3upw4tcx5sa26r6c7pr58nt59lafaiah05h6128l1zal2wul3uzf4tme5sjj6rfw7q0s8o2w9lk8aikd05r512il1zkm2x4l3v9d4tw95std6rpq7qam8oco9ltyaitz060p12s41zu72xe83vj24u5z5t326rzf7qkb8ome9m3oaj3p056d11xt1yzw2wk03uox4tbu5s8v6r547ppy8ns19l9dai9h05g7127o1z9r2wtu3uyp4tll5sik6rer7pzj8o1l9liyaij205ps12h51zj52x353v7z4tuw5ss06roc7q988obd9lspaist05zi12qw1zsw2xcv3vhr4u4q5t1v6ry87qj18ol19m2aaj2d055311wj1yyl2wim3unh4tae5s7h6r3s7pol8nql9l7uai7x05en12631z852ws33uwv4tjp5sgs6rd57py38o099lhnaihr05og12fu1zhu2x1t3v6k4ttf5sqi6rmv7q7u8o9z9lrcaire05y112pc1zrb2xba3vg44u305t036rwg7qhe8ojl9m0yaj12053q11v21ywz2wgy3ulr4t8n5s5q6r217pmy8np49l6kai6s05dl12501z6y2wqu3uvk4tie5sff6rbp7pwl8nyq9lg6aige05n612el1zgi2x0c3v4z4trs5sou6rla7q6a8o8j9lpzaiq505ww12oa1zq92xa63vew4u1q5syt6rv77qg58oic9lzqaizv052m11u11yw32wg23uku4t7n5s4n6r0w7pls8nny9l5eai5k05cc123r1z5q2wpn3uuc4th35se36raf7pve8nxo9lf7aifg05m812dm1zfk2wzf3v454tqy5so06rke7q5c8o7j9lozaip505vw12na1zp72x943vdu4u0p5sxs6ru57qf38oh99lyoaiyt051k11sy1yux2wet3ujj4t6d5s3f6qzs7pkr8nmy9l4eai4k05bd122s1z4s2wop3utd4tg55sd66r9j7pui8nwr9le8aiee05l312ce1zea2wy33v2r4tpj5sml6rj17q458o6i9lo0aio605uu12m31znx2x7q3vcf4tzb5swf6rsu7qdw8og79lxqaixx050n11rz1ytu2wdn3uib4t545s266qyi7pjh8nlr9l3bai3l05ae121r1z3k2wn83urq4tee5sbe6r7t7psw8nva9lcxaida05k512bi1zdc2wx13v1j4to65sl76rhn7q2r8o549lmnaimx05tp12l31zmz2x6q3vba4txy5suw6rr97qcb8oeo9lw8aiwh04z911qm1ysj2wcc3ugx4t3l5s0h6qws7phs8nk59l1sai24058z120e1z2b2wm43uqp4tdc5sa96r6j7prh8ntt9lbgaibs05im129y1zbr2wvh3v014tmq5sjp6rg37q148o3h9ll2aild05s612jj1zld2x533v9o4twg5sti6rpx7qay8od89luraiv004xu11p81yr52way3ufk4t2a5rza6qvo7pgo8niy9l0gai0q057i11yw1z0r2wkh3uoy4tbk5s8j6r4z7pq58nsl9la8aiaj05hb128m1zaf2wu43uyn4tlc5sid6rev7q028o2j9lk5aikf05r412id1zk42x3t3v8e4tv45ss56rol7q9q8oc69ltuaiu504ww11o51ypw2w9k3ue24t0p5rxp6qu47pf88nhq9kzhahzx056s11y51yzw2wji3unx4taj5s7i6r3x7pp28nrj9l99ai9o05gj127v1z9l2wt63uxj4tk35sh16rdi7pyq8o199lj0aijd05q712hj1zjb2x2y3v7d4ttz5sqx6rnd7q8j8ob19lsqait404vy11nb1yp62w8w3udd4szz5rwv6qt77pe98ngp9kygahyv055q11x31yyv2wih3umv4t9d5s686r2l7pnq8nq99l82ai8k05fg126s1z8j2ws33uwi4tj35sg26rci7pxo8o059lhuaii905p312gf1zi72x1t3v694tsw5spv6rma7q7e8o9t9lrhairu04uo11m11ynt2w7g3ubu4sye5rva6qro7pct8nfb9kx1ahxf054b11vo1yxh2wh43uli4t825s4z6r1f7pml8np49l6vai7905e1125a1z6z2wqk3uuy4thi5seg6raw7pw68nyr9lgjaigx05no12ew1zgj2x033v4h4tr45so46rkk7q5s8o8d9lq5aiql04te11ko1ymc2w5x3uab4swx5rtw6qqb7pbh8ne09kvtahwb053711ui1yw52wfk3ujs4t685s346qzl7pkv8nni9l5eai5x05cu12451z5t2wp83utg4tfx5scu6r9e7puq8nxd9lf7aifm05mh12ds1zfi2wz13v3c4tpu5smq6rj67q4g8o729lowaipc04s611jh1yl62w4q3u904svf5rs86qom7p9t8ncg9kueahuy051v11t71yuw2wef3uiq4t565s216qyg7pjo8nmc9l49ai4t";
  var TERM_Y0 = 1900, TERM_Y1 = 2050;
  /* 절 index k(0=소한..11=대설) → 월지 */
  var TERM_BRANCH = [1,2,3,4,5,6,7,8,9,10,11,0];
  var TERM_NAME = ["소한","입춘","경칩","청명","입하","망종","소서","입추","백로","한로","입동","대설"];

  /* 음력 테이블: 연도별 [전년 대비 1월1일 일수차(2자리 base36), 윤달(1자리), 달길이 비트(12 or 13자리)] */
  var LUNAR_STR = "0u80100101101101ao00100101011109u01010010101119v50101001001101an01101001001109u01101100101019v40110101010101ao00101011010109u01001101011019v20100101011101ao00100101011109u61010010011011ao01010010011019u01101001001019u51101100101001ao01011010101019v00101011010109u21001011011010ao01001010111019v70100101011011ao00100100110119u01010010010119u51011001001011ao00110101010019u01010110101009u41011010110101ap00010101101109u01001010110119v20100100110111ao00100100101119u60110010010110an01110010010109u01110101001019v50110110101001ao00101101101019v00010101101109u31001010101110ao01001001011109u71100100101101ao01100100101019u01101010010109u61101101001010ao01011011010019v00101011011019v40010101011011ao00010010111019u01001001011019u21100100101011ao01010100101019u71101010010101ao01011010010109u01011010101019v50101011010101ao00100110110119v00010010110119u31001001010111ao00101001010119u81010100101011ao00110100101019u00110101010109u61010110101010ao01010101101019v00100101101109u41010010101110ao01010010101119v00101001001119u30110100100110an01101100101019v70110101010101ao00101011010109u01001101011019v50100101011101ao00100101011109u01010010011109u41101001001101ao01101001001019u81101010101001ao01011010101009u01101011010109v61001011011010ao01001010110119v00100100110119u41010010011011ao01010010010119ua1011001001011ao00110101001019u00110110101009u61011010110101ap00010101101109u01001010110119v50100100110111ao00100100101119u00110010010119u30110101001010an01110101001019v80110110101001ao00101101011019v00010101101109u51001001101110ao01001001011109u01100100101109u41110010010101ao01101010010109u01101101001019v20101101010101ao00101011011009u71010101011011ap00010010111019u01001001011019u51100100101011ao01010100101019u01011010010109u31011101001010ao01011010101019v90101010110101ao00100101110109u01010010110119v50101001010111ao00101001010119u01010100101019u41011010010101ao00110101010109u01010110101019v20101010110101ao00100101101109u61010010101110ao01010010101119v00101001001119u50110100100110an01101100100119v00101101010109u31010101101010ao01001011011019vb0100101011101ao00100101011109u01010010011019u61101001001101ao01101001001019u01101010100109u51101101010100ao01011011010109v01001011011019v20100101011011ao00100100110119u71010010010111ao01010010010119u01011001001019u51011010100101ao00110110101009u01010110110109v31001010110110";
  var LUNAR_Y0 = 1899, LUNAR_Y1 = 2050;
  var LUNAR_BASE_DAYS = daysFromCivil(1900,1,1);

  /* ── 날짜 도우미 ── */
  function pad2(n){ n = String(n); return n.length < 2 ? "0" + n : n; }
  function daysFromCivil(y,m,d){ return Math.floor(Date.UTC(y, m-1, d) / 86400000); }
  function civilFromDays(n){
    var d = new Date(n * 86400000);
    return {y:d.getUTCFullYear(), m:d.getUTCMonth()+1, d:d.getUTCDate()};
  }
  function kstNow(){
    var d = new Date(Date.now() + 9*3600*1000);
    return {y:d.getUTCFullYear(), m:d.getUTCMonth()+1, d:d.getUTCDate(), hh:d.getUTCHours(), mi:d.getUTCMinutes()};
  }
  function minOfClock(y,m,d,hh,mi){ return Date.UTC(y, m-1, d, hh||0, mi||0) / 60000; }
  function clockOfMin(min){
    var d = new Date(min * 60000);
    return {y:d.getUTCFullYear(), m:d.getUTCMonth()+1, d:d.getUTCDate(), hh:d.getUTCHours(), mi:d.getUTCMinutes()};
  }

  /* ── 음력 테이블 파싱 ── */
  var LUNAR = (function(){
    var out = [], i = 0, cum = 0;
    out.push({y:1899, ny:-325, leap:0, bits:"101010110101"});   /* 1899년: 1900-01-01~01-30 보정용 */
    for (var y = 1900; y <= LUNAR_Y1; y++){
      var delta = parseInt(LUNAR_STR.substr(i,2), 36); i += 2;
      var leap = parseInt(LUNAR_STR.substr(i,1), 36); i += 1;
      var nm = 12 + (leap ? 1 : 0);
      var bits = LUNAR_STR.substr(i, nm); i += nm;
      cum += delta;
      out.push({y:y, ny:cum, leap:leap, bits:bits});
    }
    return out;
  })();
  function lunarRec(y){
    for (var i = 0; i < LUNAR.length; i++) if (LUNAR[i].y === y) return LUNAR[i];
    return null;
  }

  function lunarMonths(y){
    var r = lunarRec(y);
    if (!r) return null;
    var seq = [], i;
    for (var m = 1; m <= 12; m++){
      seq.push({m:m, leap:false, days: r.bits.charAt(seq.length) === "1" ? 30 : 29});
      if (r.leap === m){
        seq.push({m:m, leap:true, days: r.bits.charAt(seq.length) === "1" ? 30 : 29});
      }
    }
    return seq;
  }
  function lunarLeapMonth(y){ var r = lunarRec(y); return r ? r.leap : 0; }

  /* 음력 → 양력 */
  function lunarToSolar(ly, lm, ld, leap){
    if (ly < LUNAR_Y0 || ly > LUNAR_Y1) return null;
    var r = lunarRec(ly);
    if (!r) return null;
    if (leap && r.leap !== lm) return null;      /* 그 해에 그 달 윤달이 없음 */
    var ms = lunarMonths(ly), off = 0, idx = -1;
    for (var i = 0; i < ms.length; i++){
      if (ms[i].m === lm && ms[i].leap === !!leap){ idx = i; break; }
      off += ms[i].days;
    }
    if (idx < 0) return null;
    if (ld < 1 || ld > ms[idx].days) return null;
    var days = r.ny + off + (ld - 1);
    var c = civilFromDays(LUNAR_BASE_DAYS + days);
    return {y:c.y, m:c.m, d:c.d, days:days};
  }

  /* 양력 → 음력 */
  function solarToLunar(y, m, d){
    var days = daysFromCivil(y,m,d) - LUNAR_BASE_DAYS;
    if (days < 0) return null;
    var yi = -1, i;
    for (i = 0; i < LUNAR.length; i++){
      if (LUNAR[i].ny <= days) yi = i; else break;
    }
    if (yi < 0) return null;
    var r = LUNAR[yi], ms = lunarMonths(r.y);
    var rem = days - r.ny, acc = 0;
    for (i = 0; i < ms.length; i++){
      if (rem < acc + ms[i].days){
        return {y:r.y, m:ms[i].m, d:rem - acc + 1, leap:ms[i].leap};
      }
      acc += ms[i].days;
    }
    /* 2050년 12월 이후(표 끝) */
    return {y:r.y, m:12, d:rem - acc + 1, leap:false, edge:true};
  }

  /* ── 절입시각 ── */
  function termMin(y, k){
    if (y < TERM_Y0 || y > TERM_Y1) return null;
    var idx = ((y - TERM_Y0) * 12 + k) * 4;
    var m = parseInt(TERM_STR.substr(idx, 4), 36);
    return Date.UTC(y, 0, 1) / 60000 + m;
  }
  function termClock(y, k){
    var t = termMin(y, k);
    return t == null ? null : clockOfMin(t);
  }
  /* kstMin 보다 앞선(≤) 마지막 절입 */
  function lastTermBefore(kstMin, sy){
    var best = null;
    for (var y = sy - 1; y <= sy; y++){
      for (var k = 0; k < 12; k++){
        var t = termMin(y, k);
        if (t != null && t <= kstMin && (!best || t > best.t)) best = {t:t, y:y, k:k};
      }
    }
    return best;
  }
  function nextTermAfter(kstMin, sy){
    var best = null;
    for (var y = sy - 1; y <= sy + 1; y++){
      for (var k = 0; k < 12; k++){
        var t = termMin(y, k);
        if (t != null && t > kstMin && (!best || t < best.t)) best = {t:t, y:y, k:k};
      }
    }
    return best;
  }
  function prevTermBefore(kstMin, sy){
    var best = null;
    for (var y = sy - 1; y <= sy; y++){
      for (var k = 0; k < 12; k++){
        var t = termMin(y, k);
        if (t != null && t < kstMin && (!best || t > best.t)) best = {t:t, y:y, k:k};
      }
    }
    return best;
  }
  /* 절입(k)의 간지: 월지·년간 기준 연도 */
  function termMonthStem(ty, k){
    var yr = (k === 0) ? ty - 1 : ty;            /* 소한(丑月)은 전 해의 년간을 쓴다 */
    var ys = ((yr - 4) % 10 + 10) % 10;
    var br = TERM_BRANCH[k];
    return (((ys % 5) * 2 + 2 + ((br - 2 + 12) % 12)) % 10 + 10) % 10;
  }

  /* ── 60갑자 도우미 ── */
  function jdnOf(y,m,d){ return daysFromCivil(y,m,d) + 2440588; }
  function dayIdx60(y,m,d){ return (((jdnOf(y,m,d) + 49) % 60) + 60) % 60; }
  function ganjiIdx60(stem, branch){
    for (var i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return i;
    return 0;
  }
  function yearIdx60(y){ return (((y - 4) % 60) + 60) % 60; }

  /* ── 십성 ── */
  function tenGod(dayStem, other){
    var d = STEM_EL[dayStem], o = STEM_EL[other];
    var same = (dayStem % 2) === (other % 2);
    if (d === o) return same ? "비견" : "겁재";
    if ((d + 1) % 5 === o) return same ? "식신" : "상관";
    if ((d + 2) % 5 === o) return same ? "편재" : "정재";
    if ((o + 2) % 5 === d) return same ? "편관" : "정관";
    return same ? "편인" : "정인";
  }
  function jeonggi(br){
    var j = JJG[br];
    return j[2] != null ? j[2] : (j[1] != null ? j[1] : j[0]);
  }

  /* ── 12운성 ── */
  function unsungOf(dayStem, br){
    var st = UNSUNG_START[dayStem];
    var step = YIN[dayStem] ? (st - br + 12) % 12 : (br - st + 12) % 12;
    return step;                                 /* 0=장생 .. 11=양 */
  }
  /* 일간 기준 12신살 기준지 = 일간의 장생지 */
  function s12BaseOfStem(stem){ return UNSUNG_START[stem]; }
  function sinsal12(baseBr, targetBr){
    var anchor = [5,2,11,8][baseBr % 4];         /* 子辰申(0)巳 · 丑巳酉(1)寅 · 寅午戌(2)亥 · 卯未亥(3)申 */
    return (targetBr - anchor + 12) % 12;
  }

  /* ── 관계 ── */
  var YUKHAP = [[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
  var CHUNG  = [[0,6],[1,7],[2,8],[3,9],[4,10],[5,11]];
  var HYEONG = [[2,5],[5,8],[2,8],[1,10],[10,7],[1,7],[0,3]];
  var PA     = [[0,9],[6,3],[4,1],[10,7],[2,11],[5,8]];
  var HAE    = [[0,7],[1,6],[2,5],[3,4],[8,11],[9,10]];
  var WONJIN = [[0,7],[1,6],[2,9],[3,8],[4,11],[5,10]];
  var GWIMUN = [[0,9],[1,6],[2,7],[3,8],[4,11],[5,10]];
  var JIMANG = [[4,5],[10,11]];
  /* [지지1, 지지2, 지지3, 오행이름, 오행번호(0목·1화·3금·4수)] */
  var BANGHAP = [[2,3,4,"목",0],[5,6,7,"화",1],[8,9,10,"금",3],[11,0,1,"수",4]];
  var SAMHAP  = [[8,0,4,"수",4],[2,6,10,"화",1],[11,3,7,"목",0],[5,9,1,"금",3]];
  var SELF_HYEONG = [4,6,9,11];                  /* 辰午酉亥 자형 */

  function inPairs(a,b,list){
    for (var i = 0; i < list.length; i++){
      if ((list[i][0] === a && list[i][1] === b) || (list[i][0] === b && list[i][1] === a)) return true;
    }
    return false;
  }
  function inTriple(a,b,t){
    return (a === t[0] || a === t[1] || a === t[2]) && (b === t[0] || b === t[1] || b === t[2]) && a !== b;
  }
  /* 두 지지 사이의 관계 목록 (chartBranches 있으면 삼합/자형 판단에 사용) */
  function branchRels(a, b, allBranches){
    var out = [];
    if (a == null || b == null) return out;
    if (a === b){
      if (SELF_HYEONG.indexOf(a) >= 0) out.push({t:"형", s:"자형"});
      return out;
    }
    var i;
    for (i = 0; i < BANGHAP.length; i++){
      if (inTriple(a,b,BANGHAP[i])) { out.push({t:"방합", s:"방합(" + BANGHAP[i][3] + ")", e:BANGHAP[i][4]}); break; }
    }
    for (i = 0; i < SAMHAP.length; i++){
      if (inTriple(a,b,SAMHAP[i])){
        var full = allBranches && allBranches.indexOf(SAMHAP[i][0]) >= 0 && allBranches.indexOf(SAMHAP[i][1]) >= 0 && allBranches.indexOf(SAMHAP[i][2]) >= 0;
        out.push({t: full ? "삼합" : "반합", s:(full ? "삼합" : "반합") + "(" + SAMHAP[i][3] + ")", e:SAMHAP[i][4]});
        break;
      }
    }
    if (inPairs(a,b,YUKHAP)) out.push({t:"육합", s:"육합"});
    if (inPairs(a,b,CHUNG))  out.push({t:"충", s:"충"});
    if (inPairs(a,b,HYEONG)) out.push({t:"형", s:"형"});
    if (inPairs(a,b,PA))     out.push({t:"파", s:"파"});
    if (inPairs(a,b,HAE))    out.push({t:"해", s:"해"});
    if (inPairs(a,b,WONJIN)) out.push({t:"원진", s:"원진"});
    if (inPairs(a,b,GWIMUN)) out.push({t:"귀문", s:"귀문"});
    if (inPairs(a,b,JIMANG)) out.push({t:"지망", s:"지망"});
    return out;
  }

  /* 천간 합(5합) · 천간충(4충 + 10충설의 같은 음양 극까지) */
  var STEM_HAP = [[0,5,"토"],[1,6,"금"],[2,7,"수"],[3,8,"목"],[4,9,"화"]];
  var STEM_CHUNG4 = [[0,6],[1,7],[2,8],[3,9]];
  var STEM_CHUNG10 = [[0,4],[1,5],[2,6],[3,7],[4,8],[5,9]];
  function inList(a,b,list){
    for (var i = 0; i < list.length; i++){
      if ((list[i][0] === a && list[i][1] === b) || (list[i][0] === b && list[i][1] === a)) return list[i];
    }
    return null;
  }
  function stemHap(a,b){ return inList(a,b,STEM_HAP); }
  function stemChung(a,b){ return inList(a,b,STEM_CHUNG4) || inList(a,b,STEM_CHUNG10); }
  /* v5.8: 원국표 합충 밴드용 — 순수 천간 4충(甲庚·乙辛·丙壬·丁癸)만. 10충설은 다른 분석 엔진(stemChung)에만 남긴다. */
  function stemChung4(a,b){ return inList(a,b,STEM_CHUNG4); }

  /* ── 서머타임 판정 ── */
  function dstOfClock(clockMin){
    for (var i = 0; i < DST.length; i++){
      var s = DST[i][0], e = DST[i][1];
      var sm = parseClockStr(s), em = parseClockStr(e);
      if (clockMin >= sm && clockMin < em) return {on:true, from:s, to:e};
    }
    return {on:false};
  }
  function parseClockStr(s){
    var p = s.split(/[- :]/);
    return Date.UTC(+p[0], +p[1]-1, +p[2], +p[3], +p[4]) / 60000;
  }

  /* ══════════════════════ 사주 계산 ══════════════════════ */
  /* inp: {name, gender:'M'|'F', cal:'S'|'L', leap:bool, y,m,d, hh, mi, unknownTime:bool,
           regionOff:number, regionKey:string, dst:'auto'|'off', jasi:'jo'|'ya'} */
  function buildChart(inp, opts){
    opts = opts || {};
    var now = opts.now || kstNow();
    var notes = [];

    /* 1. 양력·음력 확정 */
    var sy, sm, sd;
    if (inp.cal === "L"){
      var sol = lunarToSolar(inp.y, inp.m, inp.d, !!inp.leap);
      if (!sol) return {error:"그 음력 날짜는 없습니다. 연도·월·일·윤달을 확인해 주세요."};
      sy = sol.y; sm = sol.m; sd = sol.d;
    } else {
      sy = inp.y; sm = inp.m; sd = inp.d;
      var t = daysFromCivil(sy, sm, sd);
      var chk = civilFromDays(t);
      if (chk.y !== sy || chk.m !== sm || chk.d !== sd) return {error:"그 양력 날짜는 없습니다. 월·일을 확인해 주세요."};
    }
    if (sy < 1900 || sy > 2050) return {error:"1900년 ~ 2050년 사이만 계산할 수 있습니다."};

    var lunar = solarToLunar(sy, sm, sd);

    /* 2. 시각 */
    var hh = inp.unknownTime ? 12 : inp.hh;
    var mi = inp.unknownTime ? 0 : inp.mi;
    var clockMin = minOfClock(sy, sm, sd, hh, mi);
    var dstInfo = inp.dst === "auto" ? dstOfClock(clockMin) : {on:false};
    var dstMin = dstInfo.on ? 60 : 0;
    var kstMin = clockMin - dstMin;                 /* 서머타임 보정한 실제 KST 시각 */
    var localMin = kstMin + inp.regionOff;          /* 진태양시(경도 보정) */
    var loc = clockOfMin(localMin);
    if (dstInfo.on) notes.push("서머타임 자동 적용 -60분 (" + dstInfo.from.slice(0,10) + " ~ " + dstInfo.to.slice(0,10) + ")");
    if (inp.unknownTime) notes.push("시간 모름 — 시주 제외, 절입 경계는 정오 기준");

    /* 3. 년주 (입춘 기준) */
    var ip = termMin(sy, 1);                        /* 입춘 */
    var solarYear = (ip != null && kstMin < ip) ? sy - 1 : sy;
    if (solarYear < 1899) solarYear = sy;
    var yi = yearIdx60(solarYear);
    var yStem = yi % 10, yBranch = yi % 12;

    /* 4. 월주 (절입) */
    var lt = lastTermBefore(kstMin, sy);
    var mBranch, mStem, mTerm = null;
    if (lt){
      mBranch = TERM_BRANCH[lt.k];
      mStem = termMonthStem(lt.y, lt.k);
      mTerm = {y:lt.y, k:lt.k, t:lt.t, name:TERM_NAME[lt.k]};
    } else {
      /* 표 범위 밖(1900년 1월 소한 전) — 전년 子월로 본다 */
      mBranch = 0; mStem = termMonthStem(sy - 1, 11);
    }

    /* 5. 일주 (진태양시 날짜) + 조자시/야자시 */
    var dIdx = dayIdx60(loc.y, loc.m, loc.d);
    var isLateNight = loc.hh >= 23;
    var jasiShift = (isLateNight && inp.jasi === "jo") ? 1 : 0;
    var dayPillarIdx = (dIdx + jasiShift) % 60;
    var dStem = dayPillarIdx % 10, dBranch = dayPillarIdx % 12;
    if (jasiShift) notes.push("조자시 적용 — 23시 이후라 일주를 다음 날(" + STEM_H[dStem] + BR_H[dBranch] + ")로 봄");

    /* 6. 시주 */
    var hBranch = -1, hStem = -1;
    if (!inp.unknownTime){
      var minOfDay = loc.hh * 60 + loc.mi;
      hBranch = Math.floor(((minOfDay + 60) % 1440) / 120);
      hStem = ((dStem % 5) * 2 + hBranch) % 10;
    }

    /* 7. 기둥 (화면 순서: 시·일·월·년) */
    var pillars = [
      {key:"si",  label:"시주", stem: inp.unknownTime ? null : hStem, branch: inp.unknownTime ? null : hBranch, hollow: !!inp.unknownTime},
      {key:"il",  label:"일주", stem: dStem, branch: dBranch, hollow:false},
      {key:"wol", label:"월주", stem: mStem, branch: mBranch, hollow:false},
      {key:"nyeon", label:"년주", stem: yStem, branch: yBranch, hollow:false}
    ];

    var brs = pillars.filter(function(p){ return !p.hollow; }).map(function(p){ return p.branch; });

    /* 8. 파생 정보 */
    var counts = [0,0,0,0,0];
    pillars.forEach(function(p){
      if (p.hollow) return;
      counts[STEM_EL[p.stem]]++; counts[BR_EL[p.branch]]++;
    });
    /* 육친 순 (일간 기준) */
    var yukchin = [0,0,0,0,0];  /* 비겁 식상 재성 관성 인성 */
    (function(){
      var dEl = STEM_EL[dStem];
      for (var e = 0; e < 5; e++){
        var g;
        if (e === dEl) g = 0;
        else if ((dEl + 1) % 5 === e) g = 1;
        else if ((dEl + 2) % 5 === e) g = 2;
        else if ((e + 2) % 5 === dEl) g = 3;
        else g = 4;
        yukchin[g] += counts[e];
      }
    })();

    /* 공망 */
    function gmOf(idx60){
      var start = idx60 - (idx60 % 10);
      var have = {};
      for (var i = 0; i < 10; i++) have[(start + i) % 12] = 1;
      var miss = [];
      for (var b = 0; b < 12; b++) if (!have[b]) miss.push(b);
      return miss;
    }
    var gongmang = {
      year: gmOf(yearIdx60(solarYear)),
      day: gmOf(dayPillarIdx)
    };
    gongmang.hits = {year:[], day:[]};
    pillars.forEach(function(p){
      if (p.hollow) return;
      if (gongmang.year.indexOf(p.branch) >= 0) gongmang.hits.year.push(p.key);
      if (gongmang.day.indexOf(p.branch) >= 0) gongmang.hits.day.push(p.key);
    });

    /* 천을귀인 (일간 기준) */
    var CHEONEUL_MAP = [
      [1,7],  /* 甲 丑未 */
      [0,8],  /* 乙 子申 */
      [11,9], /* 丙 亥酉 */
      [11,9], /* 丁 亥酉 */
      [1,7],  /* 戊 丑未 */
      [0,8],  /* 己 子申 */
      [1,7],  /* 庚 丑未 (또는 寅午) */
      [2,6],  /* 辛 寅午 */
      [3,5],  /* 壬 卯巳 */
      [3,5]   /* 癸 卯巳 */
    ];
    var cheoneulBranches = CHEONEUL_MAP[dStem];
    var cheoneulFound = [];
    pillars.forEach(function(p){
      if (!p.hollow && cheoneulBranches.indexOf(p.branch) >= 0 && cheoneulFound.indexOf(p.branch) < 0) cheoneulFound.push(p.branch);
    });

    /* 월령 = 월지 정기 */
    var wollyeong = jeonggi(mBranch);

    /* 9. 대운 */
    var yangYear = (yStem % 2) === 0;
    var forward = (yangYear && inp.gender === "M") || (!yangYear && inp.gender === "F");
    var nt = forward ? nextTermAfter(kstMin, sy) : prevTermBefore(kstMin, sy);
    var diffMin = 0, termRef = nt;
    if (nt) diffMin = forward ? (nt.t - kstMin) : (kstMin - nt.t);
    var daeunYears = diffMin / (3 * 1440);         /* 3일 = 1년 */
    /* 반올림 — 나머지가 1일 12시간(0.5년) 이상이면 올림 */
    var daeunNumber = Math.round(daeunYears);
    if (daeunNumber < 1) daeunNumber = 1;

    var monthIdx60 = ganjiIdx60(mStem, mBranch);
    var daeunList = [];
    for (var k = 0; k < 10; k++){
      var idx = ((monthIdx60 + (forward ? 1 : -1) * (k + 1)) % 60 + 60) % 60;
      var ds = idx % 10, db = idx % 12;
      var age = daeunNumber + 10 * k;
      var startYear = sy + age - 1;
      daeunList.push({
        k:k, idx60:idx, stem:ds, branch:db, age:age,
        startYear:startYear, endYear:startYear + 9,
        stemTG: tenGod(dStem, ds),
        branchTG: tenGod(dStem, jeonggi(db)),
        unsung: unsungOf(dStem, db),
        ss12year: sinsal12(yBranch, db),
        ss12day: sinsal12(dBranch, db),
        ss12stem: sinsal12(s12BaseOfStem(dStem), db)
      });
    }

    /* 현재 나이 (전통나이, 태어난 해 기준) */
    var curAge = now.y - sy + 1;
    var born = curAge >= 1;
    var curDaeun = -1;
    for (var d = 0; d < daeunList.length; d++){
      if (now.y >= daeunList[d].startYear && now.y <= daeunList[d].endYear) { curDaeun = d; break; }
    }

    /* 원국 글자별 상세 파생 */
    var derived = pillars.map(function(p, pi){
      if (p.hollow) return {key:p.key, label:p.label, hollow:true};
      var o = {
        key:p.key, label:p.label, hollow:false, stem:p.stem, branch:p.branch,
        stemTG: (p.key === "il") ? null : tenGod(dStem, p.stem),
        branchTG: tenGod(dStem, jeonggi(p.branch)),
        jjg: JJG[p.branch].map(function(s, si){
          return s == null ? null : {stem:s, role:JJG_ROLE[si], tg: tenGod(dStem, s), unsung: unsungOf(dStem, s)};
        }),
        unsung: unsungOf(dStem, p.branch),
        unsungSelf: unsungOf(p.stem, p.branch),
        nabeum: (ganjiIdx60(p.stem, p.branch) >> 1),
        ss12: [sinsal12(yBranch, p.branch), sinsal12(dBranch, p.branch), sinsal12(s12BaseOfStem(dStem), p.branch)]
      };
      return o;
    });

    /* 형충회합 매트릭스 (시·일·월·년 순) */
    var hch = [];
    for (var i = 0; i < 4; i++){
      hch.push([]);
      for (var j = 0; j < 4; j++){
        if (pillars[i].hollow || pillars[j].hollow){ hch[i].push([]); continue; }
        hch[i].push(branchRels(pillars[i].branch, pillars[j].branch, brs));
      }
    }

    /* 천간 합충 밴드 (v5.8 · 천을귀인 앱 기준)
       ① 다른 기둥의 표면 천간 3글자와 순수 천간 5합(甲己·乙庚·丙辛·丁壬·戊癸) / 천간 4충(甲庚·乙辛·丙壬·丁癸)
       ② 자기 기둥 지지가 품은 지장간(자좌 지장간)과의 천간 5합(암합) — 예: 癸亥의 癸는 亥 속 戊와 戊癸합
       · 다른 기둥의 지장간은 대조하지 않음, 10충설(STEM_CHUNG10) 제외, 연속 같은 토큰도 축약하지 않음
       · 예) 癸丑·戊申·癸亥·戊申 → 시 합합 · 일 합합 · 월 합합합 · 년 합합 */
    var stemBand = [];
    for (var i2 = 0; i2 < 4; i2++){
      var toks = [];
      if (!pillars[i2].hollow){
        var stB = pillars[i2].stem;
        for (var j2 = 0; j2 < 4; j2++){
          if (j2 === i2 || pillars[j2].hollow) continue;
          var stO = pillars[j2].stem;
          if (stemHap(stB, stO)) toks.push("합");
          else if (stemChung4(stB, stO)) toks.push("충");
        }
        JJG[pillars[i2].branch].forEach(function(hs){
          if (hs != null && stemHap(stB, hs)) toks.push("합");   /* 자좌 지장간과의 천간합(암합) — 충는 보지 않음 */
        });
      }
      stemBand.push(toks);
    }

    return {
      input: inp, solar:{y:sy, m:sm, d:sd}, lunar:lunar,
      birthYear: sy, birthLunarYear: lunar ? lunar.y : sy,
      clock: {y:sy, m:sm, d:sd, hh:hh, mi:mi, unknown:!!inp.unknownTime},
      clockMin: clockMin, kstMin: kstMin, localMin: localMin, loc: loc,
      dst: dstInfo, dstMin: dstMin, regionOff: inp.regionOff,
      notes: notes,
      pillars: pillars, derived: derived,
      dayStem: dStem, dayBranch: dBranch,
      solarYearPillar: solarYear,
      yearStem: yStem, yearBranch: yBranch,
      monthStem: mStem, monthBranch: mBranch, monthTerm: mTerm,
      counts: counts, yukchin: yukchin,
      gongmang: gongmang, cheoneul: cheoneulFound, cheoneulAll: cheoneulBranches,
      wollyeong: wollyeong,
      hch: hch, stemBand: stemBand,
      daeun: {forward:forward, number:daeunNumber, years:daeunYears, diffMin:diffMin, term:termRef, list:daeunList},
      curAge: curAge, born: born, curYear: now.y, curMonth: now.m, curDaeun: curDaeun,
      yangYear: yangYear
    };
  }

  /* 세운 한 해 (아무 해나) */
  function seunAt(ch, y){
    var idx = yearIdx60(y);
    var s = idx % 10, b = idx % 12;
    return {
      year:y, stem:s, branch:b, age: y - ch.birthYear + 1,
      stemTG: tenGod(ch.dayStem, s),
      branchTG: tenGod(ch.dayStem, jeonggi(b)),
      unsung: unsungOf(ch.dayStem, b),
      ss12year: sinsal12(ch.yearBranch, b),
      ss12day: sinsal12(ch.dayBranch, b),
      ss12stem: sinsal12(s12BaseOfStem(ch.dayStem), b),
      isNow: y === ch.curYear
    };
  }
  /* 그 해에 들어 있는 대운 번호 (없으면 -1: 대운 들기 전) */
  function daeunIdxAtYear(ch, y){
    for (var i = 0; i < ch.daeun.list.length; i++){
      var dd = ch.daeun.list[i];
      if (y >= dd.startYear && y <= dd.endYear) return i;
    }
    return -1;
  }
  /* 세운 목록 (선택한 대운의 10년) */
  function seunList(ch, daeunIdx){
    var dd = ch.daeun.list[daeunIdx];
    var out = [];
    for (var i = 0; i < 10; i++){
      var it = seunAt(ch, dd.startYear + i);
      it.daeunIdx = daeunIdx;
      out.push(it);
    }
    return out;
  }
  /* 세운 목록 (연도 범위 — 과거 30년~향후 10년) */
  function seunRange(ch, y0, y1){
    var out = [];
    for (var y = y0; y <= y1; y++){
      var it = seunAt(ch, y);
      it.daeunIdx = daeunIdxAtYear(ch, y);
      out.push(it);
    }
    return out;
  }

  /* 월운 목록 (선택한 해 1~12월, 양력 기준 절입) */
  function wolunList(ch, year){
    var out = [];
    for (var m = 1; m <= 12; m++){
      var b = m % 12;                             /* 1월 丑(1) .. 12월 子(0) */
      var ys = (m === 1) ? ((year - 1 - 4) % 10 + 10) % 10 : ((year - 4) % 10 + 10) % 10;
      var s = (((ys % 5) * 2 + 2 + ((b - 2 + 12) % 12)) % 10 + 10) % 10;
      var k = (b + 11) % 12;                      /* 월지 → 절 index (丑→0, 寅→1, ..., 子→11) */
      out.push({
        m:m, stem:s, branch:b, termName:TERM_NAME[k],
        stemTG: tenGod(ch.dayStem, s),
        branchTG: tenGod(ch.dayStem, jeonggi(b)),
        unsung: unsungOf(ch.dayStem, b),
        ss12year: sinsal12(ch.yearBranch, b),
        ss12day: sinsal12(ch.dayBranch, b),
        ss12stem: sinsal12(s12BaseOfStem(ch.dayStem), b),
        isNow: false
      });
    }
    if (year === ch.curYear){
      out[ch.curMonth - 1].isNow = true;
    }
    return out;
  }

  return {
    STEM_H:STEM_H, STEM_K:STEM_K, BR_H:BR_H, BR_K:BR_K, ANIMAL:ANIMAL, EL_H:EL_H, EL_K:EL_K,
    STEM_EL:STEM_EL, BR_EL:BR_EL, YIN:YIN, JJG:JJG, JJG_ROLE:JJG_ROLE, SIPSUNG:SIPSUNG,
    GROUP_OF:GROUP_OF, GROUPS:GROUPS, UNSUNG:UNSUNG, UNSUNG_H:UNSUNG_H, UNSUNG_START:UNSUNG_START, NABEUM_H:NABEUM_H, NABEUM_K:NABEUM_K,
    SINSAL12:SINSAL12, DST:DST, REGIONS:REGIONS, TERM_NAME:TERM_NAME, TERM_BRANCH:TERM_BRANCH,
    pad2:pad2, daysFromCivil:daysFromCivil, civilFromDays:civilFromDays, kstNow:kstNow,
    minOfClock:minOfClock, clockOfMin:clockOfMin,
    lunarMonths:lunarMonths, lunarLeapMonth:lunarLeapMonth, lunarToSolar:lunarToSolar, solarToLunar:solarToLunar,
    termMin:termMin, termClock:termClock, lastTermBefore:lastTermBefore, nextTermAfter:nextTermAfter,
    prevTermBefore:prevTermBefore,
    jdnOf:jdnOf, dayIdx60:dayIdx60, ganjiIdx60:ganjiIdx60, yearIdx60:yearIdx60,
    tenGod:tenGod, jeonggi:jeonggi, unsungOf:unsungOf, s12BaseOfStem:s12BaseOfStem, sinsal12:sinsal12,
    branchRels:branchRels, stemHap:stemHap, stemChung:stemChung, stemChung4:stemChung4, STEM_HAP:STEM_HAP,
    STEM_CHUNG4:STEM_CHUNG4, STEM_CHUNG10:STEM_CHUNG10,
    dstOfClock:dstOfClock,
    buildChart:buildChart, seunList:seunList, seunAt:seunAt, seunRange:seunRange, daeunIdxAtYear:daeunIdxAtYear, wolunList:wolunList
  };
})();

/* ══════════════════════════════════════════════════════════════════════════
   지온사주 v47 — 정밀 만세력 v8.0 엔진 어댑터 (V8Engine)
   · 위의 MR 은 manseryeok.html v8.0 (커밋 fc39ad9 · sha256 7ff0a605…)의
     만세력 엔진(var MR = (function(){ … })();)을 한 글자도 고치지 않고 그대로 옮긴 것이다.
     → 절기(1900~2050)·음양력·진태양시·서머타임·야자시/조자시·4주8자·지장간(子 壬 포함)·
       십신·자좌 12운성·12신살·천을귀인·합충형파해·공망·대운수(반올림)·세운·월운이
       manseryeok.html v8.0 과 같은 코드로 계산된다.
   · V8Engine.facts / yongsinOf / summary 는 manseryeok.html v8.0 의
     v4Facts(강약·조후) + v4Yongsin + v75Summary(DOM 없음)를 그대로 옮긴 것 —
     격국·용신·희신·기신·강약·조후가 만세력 v8.0 과 100% 같다.
   · V8Engine.apply(d, today) 는 지온사주 데이터(s)의 원국·대운·천을귀인·12신살·합충형파해·
     격국·용신을 v8.0 계산값으로 덮어쓴다. (지온사주 v47)
   ══════════════════════════════════════════════════════════════════════════ */
var V8Engine = (function(){
  "use strict";

  var H = MR.STEM_H, K = MR.STEM_K, BH = MR.BR_H, BK = MR.BR_K, ELH = MR.EL_H, ELK = MR.EL_K;

  /* ── manseryeok.html v8.0 v4Facts 상수 (3864~3866줄) ── */
  var V4_SEASON = [3,3,0,0,0,1,1,1,2,2,2,3];        /* 子丑寅…亥 → 3겨울 0봄 1여름 2가을 */
  var V4_SEASON_NM = ["봄", "여름", "가을", "겨울"];
  var V75_GYEOK = { 비견:"건록격", 겁재:"양인격", 식신:"식신격", 상관:"상관격", 편재:"편재격", 정재:"정재격", 편관:"편관격", 정관:"정관격", 편인:"편인격", 정인:"정인격" };

  function v4Uniq(arr){
    var out = [];
    arr.forEach(function(x){ if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function v75El(e){ return ELK[e] + "(" + ELH[e] + ")"; }

  /* ── v4Facts 중 강약·조후 부분 (3966~4074줄) ── */
  function facts(ch, year){
    var ds = ch.dayStem, dEl = MR.STEM_EL[ds];
    var R = { 비겁:dEl, 식상:(dEl+1)%5, 재성:(dEl+2)%5, 관성:(dEl+3)%5, 인성:(dEl+4)%5 };
    var c = ch.counts, curY = (year == null ? ch.curYear : year);
    var sl = MR.seunAt(ch, curY);
    var dIdx = MR.daeunIdxAtYear(ch, curY);
    var dd = dIdx < 0 ? null : ch.daeun.list[dIdx];
    var cAll = c.slice();
    if (dd){ cAll[MR.STEM_EL[dd.stem]]++; cAll[MR.BR_EL[dd.branch]]++; }
    cAll[MR.STEM_EL[sl.stem]]++; cAll[MR.BR_EL[sl.branch]]++;

    var wEl = MR.BR_EL[ch.monthBranch];
    var deuk = (wEl === R.비겁 || wEl === R.인성);
    var sup = c[R.비겁] + c[R.인성], drv = c[R.식상] + c[R.재성] + c[R.관성];
    if (deuk) sup += 2; else drv += 2;
    var strength = sup >= drv + 2 ? "신강" : (drv >= sup + 2 ? "신약" : "중화");

    var season = V4_SEASON[ch.monthBranch];
    var cf = c[1], cw = c[4];
    var jLabel = "", jNeed = -1, jBase = "";
    if (season === 3){
      if (cf === 0){ jLabel = "한습(寒濕)"; jNeed = 1; jBase = "겨울(" + BH[ch.monthBranch] + "월) 태생에 火 0개 — 한습(寒濕)으로 火가 절실"; }
      else if (cf === 1){ jLabel = "한냉(寒)"; jNeed = 1; jBase = "겨울(" + BH[ch.monthBranch] + "월) 태생에 火 1개뿐 — 한기(寒)가 있어 火가 필요"; }
      else { jLabel = "한기 완화"; jBase = "겨울(" + BH[ch.monthBranch] + "월) 태생이지만 火 " + cf + "개로 한기가 덜함"; }
    } else if (season === 1){
      if (cw === 0){ jLabel = "조열(燥熱)"; jNeed = 4; jBase = "여름(" + BH[ch.monthBranch] + "월) 태생에 水 0개 — 조열(燥熱)로 水가 절실"; }
      else if (cw === 1){ jLabel = "조열 기미"; jNeed = 4; jBase = "여름(" + BH[ch.monthBranch] + "월) 태생에 水 1개뿐 — 조열 기미가 있어 水가 필요"; }
      else { jLabel = "더위 완화"; jBase = "여름(" + BH[ch.monthBranch] + "월) 태생이지만 水 " + cw + "개로 더위가 덜함"; }
    } else if (season === 2){
      if (cw === 0){ jLabel = "건조(燥)"; jNeed = 4; jBase = "가을(" + BH[ch.monthBranch] + "월) 태생에 水 0개 — 건조(燥)해 水가 필요"; }
      else if (cw === 1 && cf >= 2){ jLabel = "조(燥) 기미"; jNeed = 4; jBase = "가을(" + BH[ch.monthBranch] + "월) 태생에 水 1개·火 " + cf + "개 — 조(燥) 기미가 있어 水가 받쳐 줘야 함"; }
      else { jLabel = "온건"; jBase = "가을(" + BH[ch.monthBranch] + "월) 태생으로 조후가 무난"; }
    } else {
      if (cf === 0 && cw <= 1){ jLabel = "서늘"; jNeed = 1; jBase = "봄(" + BH[ch.monthBranch] + "월) 태생에 火 " + cf + "개·水 " + cw + "개 — 서늘해 火가 따뜻함을 줌"; }
      else { jLabel = "온화"; jBase = "봄(" + BH[ch.monthBranch] + "월) 태생에 火 " + cf + "개·水 " + cw + "개 — 온화한 조후"; }
    }
    if (ch.monthBranch === 4) jBase += " (辰월 濕土)";

    return { ch:ch, ds:ds, dEl:dEl, R:R, c:c, cAll:cAll, curY:curY, sl:sl, dd:dd,
             wEl:wEl, deuk:deuk, sup:sup, drv:drv, strength:strength,
             season:season, seasonNm:V4_SEASON_NM[season],
             jLabel:jLabel, jNeed:jNeed, jBase:jBase };
  }

  /* ── v4Yongsin (4263~4327줄) ── */
  function yongsinOf(F){
    var c = F.c, cAll = F.cAll, R = F.R, dEl = F.dEl;
    var jEl = F.jNeed === 1 ? 1 : (F.jNeed === 4 ? 4 : -1);
    var yong = [], gi = [];
    var e;
    if (F.strength === "신강"){
      var cand = [R.식상, R.재성, R.관성];
      var best = cand[0], bs = -1;
      cand.forEach(function(x){
        var s = (c[x] === 0 ? 6 : c[x] === 1 ? 4 : c[x] === 2 ? 2 : 0) + (x === jEl ? 5 : 0) + (x === R.식상 ? 2 : 0);
        if (s > bs){ bs = s; best = x; }
      });
      yong.push(best);
      cand.forEach(function(x){ if (x !== best && c[x] === 0 && yong.length < 2) yong.push(x); });
      var giCand = [R.비겁, R.인성].filter(function(x){ return c[x] >= 1; });
      giCand.sort(function(a, b){ return c[b] - c[a]; });
      gi = giCand.length ? giCand.slice(0, 2) : [R.비겁];
    } else if (F.strength === "신약"){
      yong = [R.인성, R.비겁];
      if (jEl >= 0 && yong.indexOf(jEl) < 0) yong.unshift(jEl);
      yong = v4Uniq(yong).slice(0, 2);
      var giCand2 = [R.식상, R.재성, R.관성];
      giCand2.sort(function(a, b){ return (cAll[b] - cAll[a]) || (c[b] - c[a]); });
      gi = giCand2.slice(0, 2);
    } else {
      if (jEl >= 0) yong.push(jEl);
      var mn = 99, weak = -1;
      for (e = 0; e < 5; e++){ if (c[e] < mn){ mn = c[e]; weak = e; } }
      if (weak >= 0 && yong.indexOf(weak) < 0 && c[weak] <= 1) yong.push(weak);
      if (!yong.length) yong.push(weak >= 0 ? weak : R.식상);
      var sorted = [0,1,2,3,4].sort(function(a, b){ return cAll[b] - cAll[a]; });
      gi = sorted.filter(function(x){ return yong.indexOf(x) < 0 && cAll[x] >= 3; }).slice(0, 2);
      if (!gi.length){
        var ctrl = (yong[0] + 2) % 5;
        if (yong.indexOf(ctrl) < 0) gi = [ctrl];
      }
    }
    var yl = c[yong[0]] <= 1 ? "약" : (c[yong[0]] === 2 ? "적정" : "과다");
    var jNm = F.jNeed === 1 ? (F.season === 3 ? "겨울 한기" : (F.season === 0 ? "서늘한 봄기" : "한기")) :
              (F.jNeed === 4 ? (F.season === 1 ? "여름 조열" : "가을 건조") : "");
    var reason = "";
    if (F.strength === "신강"){
      var parts = [];
      if (jNm) parts.push(jNm);
      parts.push("비겁 " + ELH[R.비겁] + " " + c[R.비겁] + "개 과다");
      var y0 = yong[0];
      var verb = y0 === R.식상 ? (F.jNeed === 1 ? "덥히고 빼 줄" : (F.jNeed === 4 ? "눅여 주고 빼 줄" : "빼 줄")) : (y0 === R.재성 ? "덜어 낼" : "눌러 줄");
      reason = parts.join("·") + " — " + verb + " " + ELH[y0] + (c[y0] === 0 ? " 0개로 약합니다" : (c[y0] === 1 ? " 1개뿐이라 약합니다" : "가 용신입니다"));
    } else if (F.strength === "신약"){
      var z = [];
      if (c[R.인성] === 0) z.push(ELH[R.인성] + " 0개");
      var tail = z.length ? "(" + z.join("·") + "로 뿌리 없음)" : "";
      reason = "일간 " + H[F.ds] + ELH[dEl] + " 신약" + tail + " — " + yong.map(function(x){ return ELH[x]; }).join("·") + "로 받쳐 주고 " + gi.map(function(x){ return ELH[x]; }).join("·") + "를 눌러야 합니다";
    } else {
      if (jNm) reason = jNm + " 조후 — " + yong.map(function(x){ return ELH[x]; }).join("·") + "로 균형을 잡아야 합니다";
      else reason = "오행이 고른 편이나 " + ELH[yong[0]] + " " + c[yong[0]] + "개로 약해 보충이 필요합니다";
    }
    return { yong:yong, gi:gi, yLabel:yl, reason:reason };
  }

  /* ── v75Summary (4330~4346줄) ── */
  function summary(ch, year){
    var F = facts(ch, year == null ? ch.curYear : year);
    var ys = yongsinOf(F);
    var wlS = MR.jeonggi(ch.monthBranch);
    var tg = MR.tenGod(ch.dayStem, wlS);
    var yong = ys.yong.slice();
    var hui = yong.length > 1 ? yong[1] : -1;
    var shortReason;
    if (F.jNeed === 1) shortReason = F.strength + " · " + v75El(1) + " " + F.c[1] + "개 · " + F.seasonNm + "생 조후 필요";
    else if (F.jNeed === 4) shortReason = F.strength + " · " + v75El(4) + " " + F.c[4] + "개 · " + F.seasonNm + "생 조후 필요";
    else shortReason = F.strength + " · " + F.seasonNm + "생 조후 무난 · " + v75El(yong[0]) + " 보충";
    return { F:F, ys:ys, strength:F.strength, seasonNm:F.seasonNm, jNeed:F.jNeed, jLabel:F.jLabel, jBase:F.jBase,
             gyeokTg:tg, gyeok:V75_GYEOK[tg] || (tg + "격"), wlStem:wlS,
             yong:yong, hui:hui, yongTxt:v75El(yong[0]), huiTxt:hui >= 0 ? v75El(hui) : "",
             gi:ys.gi.slice(), giTxt:ys.gi.map(v75El).join("·"), yLabel:ys.yLabel,
             shortReason:shortReason, reason:ys.reason,
             sup:F.sup, drv:F.drv, deuk:F.deuk, c:F.c };
  }

  /* ── 생년월일시 → v8.0 명식 (manseryeok.html 기본 옵션: 진태양시 보정 없음 · 서머타임 자동 · 조자시) ── */
  function build(person, opts){
    person = person || {};
    opts = opts || {};
    var now = opts.now || (function(){ var k = MR.kstNow(); return { y:k.y, m:k.m, d:k.d, hh:k.hh, mi:k.mi }; })();
    var hour = Number(person.hour);
    var unknown = !(hour >= 0 && hour <= 23);
    var inp = {
      name: person.name || "",
      gender: (String(person.gender || "").toUpperCase().charAt(0) === "F") ? "F" : "M",
      cal: "S", leap: false,
      y: Number(person.year), m: Number(person.month), d: Number(person.day),
      hh: unknown ? 12 : hour, mi: 0, unknownTime: unknown,
      regionOff: (opts.regionOff != null ? opts.regionOff : 0),
      regionKey: opts.regionKey || "none",
      dst: opts.dst || "auto",
      jasi: opts.jasi || "jo"
    };
    return MR.buildChart(inp, { now: now });
  }

  var KEY_TO_KEY = { si:"시주", il:"일주", wol:"월주", nyeon:"년주" };
  var KEY_TO_POS = { si:"시지", il:"일지", wol:"월지", nyeon:"년지" };

  function pillarOf(ch, key){
    for (var i = 0; i < ch.pillars.length; i++) if (ch.pillars[i].key === key) return ch.pillars[i];
    return null;
  }
  function derivedOf(ch, key){
    for (var i = 0; i < ch.derived.length; i++) if (ch.derived[i].key === key) return ch.derived[i];
    return null;
  }

  /* ── 원국 합충형파해 — v8.0 hch(지지) + 천간 5합·4충(stemHap/stemChung4) ── */
  var REL_ORDER = { "충":0, "형":1, "천간충":2, "합":3, "육합":3, "삼합":4, "반합":5, "방합":6, "파":7, "해":8, "원진":9, "천간합":10, "귀문":11, "지망":12 };
  function interactionsOf(ch){
    var list = ["nyeon","wol","il","si"];   /* 지온사주 기둥 순서: 년·월·일·시 */
    var out = [];
    for (var a = 0; a < 4; a++){
      for (var b = a + 1; b < 4; b++){
        var ia = -1, ib = -1;
        for (var q = 0; q < 4; q++){
          if (ch.pillars[q].key === list[a]) ia = q;
          if (ch.pillars[q].key === list[b]) ib = q;
        }
        var pa = ch.pillars[ia], pb = ch.pillars[ib];
        if (!pa || !pb || pa.hollow || pb.hollow) continue;
        var pos = KEY_TO_KEY[list[a]] + "·" + KEY_TO_KEY[list[b]];
        var stc = K[pa.stem] + K[pb.stem];
        if (MR.stemHap(pa.stem, pb.stem))
          out.push({ scope:"천간", pos:pos, chars:stc, kind:"천간합", desc:stc + " 합" });
        else if (MR.stemChung4(pa.stem, pb.stem))
          out.push({ scope:"천간", pos:pos, chars:stc, kind:"천간충", desc:stc + " 충" });
        var brc = BK[pa.branch] + BK[pb.branch];
        var rels = (ch.hch[ia] && ch.hch[ia][ib]) ? ch.hch[ia][ib] : [];
        for (var r = 0; r < rels.length; r++){
          var x = rels[r];
          out.push({ scope:"지지", pos:pos, chars:brc, kind:x.t, desc:(brc + " " + x.s), e:(x.e != null ? x.e : null) });
        }
      }
    }
    var wrapped = out.map(function(x, i){ return { x:x, i:i }; });
    wrapped.sort(function(p, q){
      var op = REL_ORDER.hasOwnProperty(p.x.kind) ? REL_ORDER[p.x.kind] : 20;
      var oq = REL_ORDER.hasOwnProperty(q.x.kind) ? REL_ORDER[q.x.kind] : 20;
      if (op !== oq) return op - oq;
      return p.i - q.i;
    });
    return wrapped.map(function(w){ return w.x; });
  }

  var CHEONEUL_DESC = "하늘의 귀인(天乙貴人) — 어려울 때 도와주는 사람이 나타나는 대표적인 길신입니다. 인연을 오래 관리할수록 큰 힘이 됩니다.";

  /* ── 지온사주 데이터(s)를 v8.0 계산값으로 덮어쓴다 ── */
  function apply(d, today){
    if (!d || !d.person) return d;
    var p = d.person;
    if (!p.year || !p.month || !p.day) return d;
    var nowOpt = null;
    if (today && today.year){
      nowOpt = { now: { y: Number(today.year), m: Number(today.month || 1), d: Number(today.day || 1) } };
    }
    var ch = build(p, nowOpt);
    if (!ch || ch.error) return d;

    var ds = ch.dayStem, dEl = MR.STEM_EL[ds];
    var sum = summary(ch, ch.curYear);
    var yong = sum.yong, hui = sum.hui, gi = sum.gi;

    /* 1) 원국 4기둥 — 년·월·일·시 순서 */
    var order = ["nyeon","wol","il","si"];
    var pillars = [];
    order.forEach(function(k){
      var p8 = pillarOf(ch, k);
      if (!p8 || p8.hollow){ pillars.push({ key: KEY_TO_KEY[k], empty: true, label: "시간 모름" }); return; }
      var st = p8.stem, br = p8.branch;
      var dv = derivedOf(ch, k);
      pillars.push({
        key: KEY_TO_KEY[k], label: KEY_TO_KEY[k],
        stem: K[st], stem_hanja: H[st],
        branch: BK[br], branch_hanja: BH[br],
        hanja: H[st] + BH[br], ganji: K[st] + BK[br],
        stem_el: ELK[MR.STEM_EL[st]], branch_el: ELK[MR.BR_EL[br]],
        stem_yy: MR.YIN[st] ? "음" : "양",
        branch_yy: (br % 2) ? "음" : "양",
        god_stem: MR.tenGod(ds, st),
        god_branch: MR.tenGod(ds, MR.jeonggi(br)),
        stage: dv && !dv.hollow ? MR.UNSUNG[dv.unsung] : "",
        stage_self: dv && !dv.hollow ? MR.UNSUNG[dv.unsungSelf] : "",
        nabeum: dv && !dv.hollow ? MR.NABEUM_K[dv.nabeum] : "",
        ss12: dv && !dv.hollow ? [ MR.SINSAL12[dv.ss12[0]], MR.SINSAL12[dv.ss12[1]], MR.SINSAL12[dv.ss12[2]] ] : null,
        cheoneul: ch.cheoneul.indexOf(br) >= 0
      });
    });
    d.pillars = pillars;

    /* 2) 오행 개수 */
    d.elements = { wood: ch.counts[0], fire: ch.counts[1], earth: ch.counts[2], metal: ch.counts[3], water: ch.counts[4] };

    /* 3) 일간 */
    var prevDm = d.day_master || {};
    d.day_master = {
      stem: K[ds], hanja: H[ds],
      element: ELK[dEl], element_key: ["wood","fire","earth","metal","water"][dEl],
      polarity: MR.YIN[ds] ? "음" : "양",
      note: (typeof DAY_MASTER_NOTE !== "undefined" && DAY_MASTER_NOTE[K[ds]]) ? DAY_MASTER_NOTE[K[ds]] : (prevDm.note || "")
    };

    /* 4) 격국·용신 — v8.0 v75Summary */
    var relation = {};
    var GN = ["비겁","식상","재성","관성","인성"];
    for (var g = 0; g < 5; g++) relation[GN[g]] = ELK[(dEl + g) % 5];
    d.yongshin = {
      strength: sum.strength,
      score: { "강": sum.sup, "약": sum.drv },
      useful: ELK[yong[0]],
      favored: (hui >= 0 ? ELK[yong[1]] : ""),
      avoid: (gi.length ? ELK[gi[0]] : ""),
      description: sum.reason,
      relation: relation,
      v8: { gyeok: sum.gyeok, gyeokTg: sum.gyeokTg, wlStem: K[sum.wlStem], yLabel: sum.yLabel,
            shortReason: sum.shortReason, reason: sum.reason, jLabel: sum.jLabel, jBase: sum.jBase,
            yongTxt: sum.yongTxt, huiTxt: sum.huiTxt, giTxt: sum.giTxt }
    };

    /* 5) 대운 — v8.0 daeun.list (10개 · 대운수 반올림 · startYear = 생년 + 대운수 - 1) */
    var dlist = [];
    for (var i = 0; i < ch.daeun.list.length; i++){
      var dd = ch.daeun.list[i];
      dlist.push({
        ganji: K[dd.stem] + BK[dd.branch], hanja: H[dd.stem] + BH[dd.branch],
        start_age: dd.age, end_age: dd.age + 9,
        start_year: dd.startYear, end_year: dd.endYear,
        god_stem: dd.stemTG, god_branch: dd.branchTG,
        stage: MR.UNSUNG[dd.unsung],
        ss12: [ MR.SINSAL12[dd.ss12year], MR.SINSAL12[dd.ss12day], MR.SINSAL12[dd.ss12stem] ]
      });
    }
    d.daeun = { direction: ch.daeun.forward ? "순행" : "역행", start_age: ch.daeun.number, current: ch.curDaeun,
                pillars: dlist, number: ch.daeun.number, forward: ch.daeun.forward, years: ch.daeun.years };

    /* 6) 신살 — 천을귀인은 v8.0 값으로 교체 (나머지 별은 기존 설명 유지) */
    var keep = (d.shinsal || []).filter(function(x){
      return x && x.name && x.name !== "천을귀인" && MR.SINSAL12.indexOf(x.name) < 0;
    });
    var ceAdd = [];
    ["nyeon","wol","il","si"].forEach(function(k){
      var p8 = pillarOf(ch, k);
      if (!p8 || p8.hollow) return;
      if (ch.cheoneul.indexOf(p8.branch) >= 0){
        ceAdd.push({ name: "천을귀인", hanja: "天乙貴人", position: KEY_TO_POS[p8.key], type: "positive", description_ko: CHEONEUL_DESC });
      }
    });
    d.shinsal = keep.concat(ceAdd);

    /* 7) 기둥끼리의 합충형파해 — v8.0 hch 기준 (manse.interactions 가 이 목록을 그대로 쓴다) */
    d.interactions = [];   /* v47 — API 원국 작용 목록은 쓰지 않는다. 원국 합충은 manse.interactions(v8.0 hch) 하나로 통일 */
    try { Object.defineProperty(d, "_v8inter", { value: interactionsOf(ch), enumerable: false, configurable: true, writable: true }); } catch (e){ d._v8inter = interactionsOf(ch); }

    /* 8) 요약 줄 · 올해 세운 */
    var ssum = pillars.filter(function(x){ return !x.empty; }).map(function(x){ return x.ganji; }).join(" ");
    d.summary_text = ssum;
    var sl = sum.F.sl;
    d.year_fortune = { year: ch.curYear, ganji: K[sl.stem] + BK[sl.branch],
                       ganji_hanja: H[sl.stem] + BH[sl.branch], zodiac: MR.ANIMAL[sl.branch] };

    /* 9) 원본 명식(내부용, 직렬화 제외) + 만세력에 넘길 v8 요약 */
    var v8manse = {
      ver: "8.0",
      gyeok: sum.gyeok, gyeokTg: sum.gyeokTg, wlStem: K[sum.wlStem],
      strength: sum.strength, score: { "강": sum.sup, "약": sum.drv },
      seasonNm: sum.seasonNm, jLabel: sum.jLabel, jBase: sum.jBase, jNeed: sum.jNeed,
      yong: yong.map(function(x){ return ELK[x]; }),
      hui: hui >= 0 ? ELK[yong[1]] : "",
      gi: gi.map(function(x){ return ELK[x]; }),
      yongTxt: sum.yongTxt, huiTxt: sum.huiTxt, giTxt: sum.giTxt, yLabel: sum.yLabel,
      shortReason: sum.shortReason, reason: sum.reason,
      daeunNumber: ch.daeun.number, daeunForward: ch.daeun.forward,
      cheoneul: ch.cheoneul.map(function(b){ return BK[b]; }),
      cheoneulH: ch.cheoneul.map(function(b){ return BH[b]; }),
      gongmang: { year: ch.gongmang.year.map(function(b){ return BK[b]; }), day: ch.gongmang.day.map(function(b){ return BK[b]; }) },
      wollyeong: K[ch.wollyeong],
      jasi: (ch.input && ch.input.jasi) || "jo",
      notes: ch.notes || []
    };
    try { Object.defineProperty(d, "_v8ch", { value: ch, enumerable: false, configurable: true, writable: true }); } catch (e){ d._v8ch = ch; }
    try { Object.defineProperty(d, "_v8sum", { value: v8manse, enumerable: false, configurable: true, writable: true }); } catch (e){ d._v8sum = v8manse; }
    return d;
  }

  /* ── 교차 검산용: 한 사람의 v8.0 핵심 값 ── */
  function checkOf(person, opts){
    var ch = build(person, opts);
    if (!ch || ch.error) return { error: (ch && ch.error) || "build error" };
    var sum = summary(ch, ch.curYear);
    var out = { pillars: {}, daeun: [], seun: [], cheoneul: [], gongmang: {} };
    ch.pillars.forEach(function(p8){
      var dv = derivedOf(ch, p8.key);
      out.pillars[KEY_TO_KEY[p8.key]] = p8.hollow ? { hollow: true } : {
        ganji: K[p8.stem] + BK[p8.branch],
        stemTG: MR.tenGod(ch.dayStem, p8.stem),
        branchTG: MR.tenGod(ch.dayStem, MR.jeonggi(p8.branch)),
        jjg: dv.jjg.map(function(x){ return x ? { stem: K[x.stem], role: x.role, tg: x.tg } : null; }),
        unsung: MR.UNSUNG[dv.unsung],
        unsungSelf: MR.UNSUNG[dv.unsungSelf],
        ss12: [ MR.SINSAL12[dv.ss12[0]], MR.SINSAL12[dv.ss12[1]], MR.SINSAL12[dv.ss12[2]] ]
      };
    });
    ch.daeun.list.forEach(function(dd){
      out.daeun.push({ ganji: K[dd.stem] + BK[dd.branch], age: dd.age, startYear: dd.startYear,
                       godStem: dd.stemTG, godBranch: dd.branchTG, unsung: MR.UNSUNG[dd.unsung] });
    });
    for (var y = ch.curYear; y < ch.curYear + 5; y++){
      var s = MR.seunAt(ch, y);
      out.seun.push({ year: y, ganji: K[s.stem] + BK[s.branch], godStem: s.stemTG, godBranch: s.branchTG, unsung: MR.UNSUNG[s.unsung] });
    }
    out.cheoneul = ch.cheoneul.map(function(b){ return BK[b]; });
    out.gongmang = { day: ch.gongmang.day.map(function(b){ return BK[b]; }), year: ch.gongmang.year.map(function(b){ return BK[b]; }) };
    out.daeunNumber = ch.daeun.number; out.forward = ch.daeun.forward;
    out.gyeok = sum.gyeok; out.strength = sum.strength;
    out.yong = sum.yong.map(function(x){ return ELK[x]; });
    out.hui = sum.hui >= 0 ? ELK[sum.yong[1]] : ""; out.gi = sum.gi.map(function(x){ return ELK[x]; });
    out.score = { gang: sum.sup, yak: sum.drv };
    return out;
  }

  return { version: "8.0", MR: MR, build: build, summary: summary, facts: facts, interactionsOf: interactionsOf,
           apply: apply, checkOf: checkOf };
})();
