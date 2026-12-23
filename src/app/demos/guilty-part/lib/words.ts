import type { Fault, Part, Question, Store } from "./machine.ts";

/** Every text of the page in four languages: English, Hindi, Arabic and Chinese. */
export const LANGS = [
  { id: "en", name: "English", dir: "ltr", speech: "en-IN" },
  { id: "hi", name: "हिन्दी", dir: "ltr", speech: "hi-IN" },
  { id: "ar", name: "العربية", dir: "rtl", speech: "ar-AE" },
  { id: "zh", name: "中文", dir: "ltr", speech: "zh-CN" },
] as const;
export type Lang = (typeof LANGS)[number]["id"];
type Four = readonly [en: string, hi: string, ar: string, zh: string];
export const pick = (four: Four, lang: Lang) => four[LANGS.findIndex((l) => l.id === lang)];

export const PART_NAMES: Record<Part, Four> = {
  hoistBrake: ["Hoist brake", "होइस्ट ब्रेक", "فرامل الرفع", "卷扬制动器"],
  hoistValve: ["Hoist holding valve", "होइस्ट होल्डिंग वाल्व", "صمام تثبيت الرفع", "卷扬平衡阀"],
  hoistMotor: ["Hoist motor", "होइस्ट मोटर", "محرك الرفع", "卷扬马达"],
  hoistGear: ["Hoist gear", "होइस्ट गियर", "ترس الرفع", "卷扬齿轮"],
  topSwitch: ["Top limit switch", "ऊपरी लिमिट स्विच", "مفتاح الحد العلوي", "高度限位开关"],
  boomCylinder: ["Boom cylinder", "बूम सिलेंडर", "أسطوانة الذراع", "变幅油缸"],
  boomValve: ["Boom lock valve", "बूम लॉक वाल्व", "صمام قفل الذراع", "变幅平衡阀"],
  boomHose: ["Boom hose", "बूम होज़", "خرطوم الذراع", "变幅油管"],
  pads: ["Slide pads", "स्लाइड पैड", "وسادات الانزلاق", "吊臂滑块"],
  teleCylinder: ["Boom extension cylinder", "बूम एक्सटेंशन सिलेंडर", "أسطوانة تمديد الذراع", "伸缩油缸"],
  pump: ["Main pump", "मुख्य पंप", "المضخة الرئيسية", "主油泵"],
  cooler: ["Oil cooler", "ऑयल कूलर", "مبرد الزيت", "液压油散热器"],
  filter: ["Oil filter", "ऑयल फ़िल्टर", "فلتر الزيت", "液压油滤芯"],
  engine: ["Engine", "इंजन", "المحرك", "发动机"],
  turnBrake: ["Slewing brake", "स्लूइंग ब्रेक", "فرامل الدوران", "回转制动器"],
  turnMotor: ["Slewing motor", "स्लूइंग मोटर", "محرك الدوران", "回转马达"],
  turnRing: ["Slewing ring", "स्लूइंग रिंग", "حلقة الدوران", "回转支承"],
  legValve: ["Leg lock valve", "लेग लॉक वाल्व", "صمام قفل الرجل", "支腿液压锁"],
  legCylinder: ["Leg cylinder", "लेग सिलेंडर", "أسطوانة الرجل", "支腿油缸"],
  ground: ["Soft ground", "नरम ज़मीन", "أرض رخوة", "地面松软"],
  loadSensor: ["Load sensor", "लोड सेंसर", "حساس الحمل", "载荷传感器"],
  lengthReel: ["Boom length reel", "बूम लंबाई रील", "بكرة قياس طول الذراع", "臂长传感器卷筒"],
  computer: ["Load computer", "लोड कंप्यूटर", "كمبيوتر الحمل", "力矩限制器"],
  slipRing: ["Slip ring", "स्लिप रिंग", "حلقة الانزلاق الكهربائية", "导电滑环"],
  joystick: ["Control lever", "कंट्रोल लीवर", "ذراع التحكم", "操纵手柄"],
};

/** What to do when this part is the guilty one. */
export const FIXES: Record<Part, Four> = {
  hoistBrake: ["Change the brake discs and set the gap.", "ब्रेक डिस्क बदलें और गैप सेट करें।", "غيّر أقراص الفرامل واضبط الفراغ.", "更换制动片并调整间隙。"],
  hoistValve: ["Change the valve cartridge and its seals.", "वाल्व कार्ट्रिज और उसकी सील बदलें।", "غيّر قلب الصمام وحلقات الإحكام.", "更换平衡阀阀芯和密封件。"],
  hoistMotor: ["Change the motor. Keep the hoses clean while they are open.", "मोटर बदलें। होज़ खुले होने पर उन्हें साफ़ रखें।", "غيّر المحرك وحافظ على نظافة الخراطيم وهي مفتوحة.", "更换马达，拆开油管时保持清洁。"],
  hoistGear: ["Drain the gear oil, look for metal and change the worn gear.", "गियर ऑयल निकालें, धातु के टुकड़े देखें और घिसा गियर बदलें।", "صرّف زيت التروس وابحث عن المعدن وغيّر الترس المتآكل.", "放出齿轮油，检查金属屑，更换磨损齿轮。"],
  topSwitch: ["Change the switch and check that its small weight hangs free.", "स्विच बदलें और देखें कि उसका छोटा वज़न आज़ाद लटके।", "غيّر المفتاح وتأكد أن ثقله الصغير يتدلى بحرية.", "更换开关，确认小重锤能自由悬挂。"],
  boomCylinder: ["Support the boom first. Then change the seal set.", "पहले बूम को सहारा दें। फिर सील सेट बदलें।", "اسند الذراع أولاً ثم غيّر طقم الإحكام.", "先支撑吊臂，再更换密封组件。"],
  boomValve: ["Support the boom first. Then change the lock valve.", "पहले बूम को सहारा दें। फिर लॉक वाल्व बदलें।", "اسند الذراع أولاً ثم غيّر صمام القفل.", "先支撑吊臂，再更换平衡阀。"],
  boomHose: ["Support the boom first. Then change the hose.", "पहले बूम को सहारा दें। फिर होज़ बदलें।", "اسند الذراع أولاً ثم غيّر الخرطوم.", "先支撑吊臂，再更换油管。"],
  pads: ["Clean the boom, change the pads and put on new grease.", "बूम साफ़ करें, पैड बदलें और नई ग्रीस लगाएँ।", "نظّف الذراع وغيّر الوسادات وضع شحماً جديداً.", "清洁吊臂，更换滑块并涂新润滑脂。"],
  teleCylinder: ["Pull the boom in fully. Then change the seal set.", "बूम को पूरा अंदर करें। फिर सील सेट बदलें।", "أدخل الذراع بالكامل ثم غيّر طقم الإحكام.", "先全缩吊臂，再更换密封组件。"],
  pump: ["Change the pump and the filter together.", "पंप और फ़िल्टर एक साथ बदलें।", "غيّر المضخة والفلتر معاً.", "同时更换油泵和滤芯。"],
  cooler: ["Blow the dust out from the inside and test the fan.", "अंदर से हवा मारकर धूल निकालें और पंखा जाँचें।", "انفخ الغبار من الداخل واختبر المروحة.", "由内向外吹净灰尘，并测试风扇。"],
  filter: ["Change the filter and look for metal in the old one.", "फ़िल्टर बदलें और पुराने में धातु के टुकड़े देखें।", "غيّر الفلتر وابحث عن معدن في القديم.", "更换滤芯，并检查旧滤芯有无金属屑。"],
  engine: ["Change the air filter first, then check the fuel.", "पहले एयर फ़िल्टर बदलें, फिर ईंधन जाँचें।", "غيّر فلتر الهواء أولاً ثم افحص الوقود.", "先更换空气滤芯，再检查燃油。"],
  turnBrake: ["Check the release pressure and change the brake discs.", "रिलीज़ प्रेशर जाँचें और ब्रेक डिस्क बदलें।", "افحص ضغط التحرير وغيّر أقراص الفرامل.", "检查解除压力并更换制动片。"],
  turnMotor: ["Lock the upper part. Then change the motor.", "ऊपरी हिस्सा लॉक करें। फिर मोटर बदलें।", "ثبّت الجزء العلوي ثم غيّر المحرك.", "先锁定上车，再更换马达。"],
  turnRing: ["Grease the ring and measure its play before any lift.", "रिंग में ग्रीस लगाएँ और उठाने से पहले उसका प्ले नापें।", "شحّم الحلقة وقِس الخلوص قبل أي رفع.", "润滑回转支承，起吊前测量间隙。"],
  legValve: ["Put blocks under the crane. Then change the lock valve.", "क्रेन के नीचे ब्लॉक रखें। फिर लॉक वाल्व बदलें।", "ضع دعامات تحت الرافعة ثم غيّر صمام القفل.", "先垫实车架，再更换液压锁。"],
  legCylinder: ["Put blocks under the crane. Then change the seal set.", "क्रेन के नीचे ब्लॉक रखें। फिर सील सेट बदलें।", "ضع دعامات تحت الرافعة ثم غيّر طقم الإحكام.", "先垫实车架，再更换密封组件。"],
  ground: ["The crane is fine. Use a bigger plate or move to harder ground.", "क्रेन ठीक है। बड़ी प्लेट लगाएँ या सख़्त ज़मीन पर जाएँ।", "الرافعة سليمة. استخدم لوحاً أكبر أو انتقل إلى أرض أصلب.", "起重机没问题。换更大的垫板或移到坚硬地面。"],
  loadSensor: ["Change the sensor and test it with a known weight.", "सेंसर बदलें और जाने हुए वज़न से जाँचें।", "غيّر الحساس واختبره بوزن معروف.", "更换传感器，并用已知重量校验。"],
  lengthReel: ["Change the reel cable and set the length again.", "रील की केबल बदलें और लंबाई फिर से सेट करें।", "غيّر كابل البكرة واضبط الطول من جديد.", "更换卷筒拉线并重新标定长度。"],
  computer: ["Save the settings, change the unit and load them again.", "सेटिंग सेव करें, यूनिट बदलें और उन्हें फिर लोड करें।", "احفظ الإعدادات وغيّر الوحدة ثم حمّلها من جديد.", "备份参数，更换主机后重新导入。"],
  slipRing: ["Clean the rings and change the worn brushes.", "रिंग साफ़ करें और घिसे ब्रश बदलें।", "نظّف الحلقات وغيّر الفرش المتآكلة.", "清洁滑环，更换磨损的电刷。"],
  joystick: ["Change the lever and set its middle position.", "लीवर बदलें और उसकी बीच की स्थिति सेट करें।", "غيّر الذراع واضبط وضعه الأوسط.", "更换手柄并校准中位。"],
};

export const FAULT_NAMES: Record<Fault, Four> = {
  hookStuck: ["The hook will not go up", "हुक ऊपर नहीं जा रहा", "الخطاف لا يرتفع", "吊钩升不起来"],
  hookDrops: ["The hook drops by itself", "हुक अपने आप नीचे आ रहा है", "الخطاف ينزل وحده", "吊钩自己下滑"],
  boomSinks: ["The boom comes down by itself", "बूम अपने आप नीचे आ रहा है", "الذراع ينزل وحده", "吊臂自己下落"],
  boomShakes: ["The boom shakes when it moves out", "बूम बाहर निकलते समय हिलता है", "الذراع يهتز عند التمديد", "吊臂伸出时抖动"],
  slow: ["Everything is slow when it is hot", "गर्म होने पर सब कुछ धीमा है", "كل شيء بطيء عندما ترتفع الحرارة", "天热时所有动作都慢"],
  noTurn: ["The crane will not turn", "क्रेन घूम नहीं रही", "الرافعة لا تدور", "起重机转不动"],
  legSinks: ["One leg goes down slowly", "एक लेग धीरे-धीरे नीचे जा रहा है", "إحدى الأرجل تنزل ببطء", "一条支腿慢慢下沉"],
  wrongLoad: ["The load number is wrong", "लोड का नंबर ग़लत है", "رقم الحمل خاطئ", "载荷显示不对"],
};

export const ASKS: Record<Question, Four> = {
  engineOff: ["Does it also happen with the engine off?", "क्या इंजन बंद होने पर भी ऐसा होता है?", "هل يحدث هذا والمحرك متوقف؟", "发动机关闭时也会这样吗？"],
  drops: ["Do you see oil dripping?", "क्या तेल टपकता दिखता है?", "هل ترى زيتاً يتسرب؟", "看到漏油了吗？"],
  hot: ["Is it worse after an hour of work?", "क्या एक घंटे काम के बाद यह बढ़ जाता है?", "هل يزداد الأمر سوءاً بعد ساعة عمل؟", "工作一小时后更严重吗？"],
  others: ["Are the other movements slow too?", "क्या बाकी हरकतें भी धीमी हैं?", "هل الحركات الأخرى بطيئة أيضاً؟", "其他动作也变慢了吗？"],
  whine: ["Does the pump whine?", "क्या पंप से सीटी जैसी आवाज़ आती है?", "هل تصدر المضخة صفيراً؟", "油泵有尖叫声吗？"],
  grind: ["Do you hear grinding?", "क्या घिसने की आवाज़ आती है?", "هل تسمع صوت احتكاك؟", "听到摩擦声了吗？"],
  alarm: ["Is there a red light in the cab?", "क्या केबिन में लाल बत्ती जल रही है?", "هل يوجد ضوء أحمر في المقصورة؟", "驾驶室里有红灯亮吗？"],
  restart: ["Is it fine for a while after you switch the power off and on?", "क्या पावर बंद-चालू करने पर थोड़ी देर ठीक रहता है?", "هل يعمل جيداً لفترة بعد إطفاء الكهرباء وتشغيلها؟", "断电重启后会好一阵吗？"],
  turning: ["Does it come and go when the crane turns?", "क्या क्रेन घूमने पर यह आता-जाता है?", "هل يظهر ويختفي عندما تدور الرافعة؟", "起重机回转时会时好时坏吗？"],
  twoLevers: ["Does the same job work with the second lever?", "क्या दूसरे लीवर से वही काम हो जाता है?", "هل تعمل الحركة نفسها بالذراع الثاني؟", "用另一个手柄能动作吗？"],
  overload: ["Does the screen show a heavy load on an empty hook?", "क्या खाली हुक पर भी स्क्रीन भारी लोड दिखाती है?", "هل تُظهر الشاشة حملاً ثقيلاً والخطاف فارغ؟", "空钩时屏幕也显示重载吗？"],
  touched: ["Is the small weight at the boom tip stuck?", "क्या बूम की नोक वाला छोटा वज़न अटका है?", "هل الثقل الصغير عند طرف الذراع عالق؟", "臂头的小重锤卡住了吗？"],
  notLevel: ["Does the length on the screen jump?", "क्या स्क्रीन पर लंबाई उछलती है?", "هل يقفز رقم الطول على الشاشة؟", "屏幕上的臂长会跳动吗？"],
  parked: ["Is the number right when the boom rests?", "क्या बूम के आराम पर नंबर सही होता है?", "هل الرقم صحيح عندما يستقر الذراع؟", "吊臂放平时数字正确吗？"],
  longer: ["Does it change when the boom gets longer?", "क्या बूम लंबा होने पर यह बदलता है?", "هل يتغير عندما يطول الذراع؟", "吊臂伸长时会变化吗？"],
  byHand: ["Does it move if you push the valve by hand?", "क्या वाल्व को हाथ से दबाने पर यह चलता है?", "هل يتحرك إذا ضغطت الصمام باليد؟", "用手推阀芯能动作吗？"],
  unplug: ["Does it stop when you unplug the control lever?", "क्या कंट्रोल लीवर का प्लग निकालने पर यह रुकता है?", "هل يتوقف عند فصل ذراع التحكم؟", "拔掉手柄插头后会停止吗？"],
  empty: ["Does it also happen with an empty hook?", "क्या खाली हुक पर भी ऐसा होता है?", "هل يحدث أيضاً والخطاف فارغ؟", "空钩时也会这样吗？"],
  filterNew: ["Was the oil filter changed this year?", "क्या इस साल ऑयल फ़िल्टर बदला गया था?", "هل تم تغيير فلتر الزيت هذه السنة؟", "今年换过滤芯吗？"],
  dust: ["Is the oil cooler full of dust?", "क्या ऑयल कूलर धूल से भरा है?", "هل مبرد الزيت مليء بالغبار؟", "散热器积满灰尘了吗？"],
  smoke: ["Does the engine blow black smoke?", "क्या इंजन से काला धुआँ निकलता है?", "هل يخرج دخان أسود من المحرك؟", "发动机冒黑烟吗？"],
  click: ["Do you hear the brake open?", "क्या ब्रेक खुलने की आवाज़ आती है?", "هل تسمع الفرامل وهي تفتح؟", "能听到制动器打开的声音吗？"],
  hose: ["Take off the return hose. Does oil keep coming out?", "रिटर्न होज़ निकालें। क्या तेल आता रहता है?", "افصل خرطوم الراجع. هل يستمر خروج الزيت؟", "拆下回油管，油会一直流出来吗？"],
  swap: ["Swap the lock valves of two legs. Does the other leg sink now?", "दो लेग के लॉक वाल्व आपस में बदलें। क्या अब दूसरा लेग नीचे जाता है?", "بدّل صمامي القفل بين رجلين. هل تنزل الرجل الأخرى الآن؟", "对调两条支腿的液压锁，换另一条下沉吗？"],
  pressed: ["Is the ground under the plate pressed in?", "क्या प्लेट के नीचे की ज़मीन धँसी है?", "هل الأرض تحت اللوح منضغطة؟", "垫板下的地面压陷了吗？"],
  grease: ["Is the grease on the boom dry or full of sand?", "क्या बूम की ग्रीस सूखी है या रेत से भरी है?", "هل شحم الذراع جاف أو مليء بالرمل؟", "吊臂润滑脂干了或进沙了吗？"],
  thin: ["Is the brake disc thinner than the mark?", "क्या ब्रेक डिस्क निशान से पतली है?", "هل قرص الفرامل أرق من العلامة؟", "制动片比标记线薄吗？"],
};

export const STORE_NAMES: Record<Store, Four> = {
  jebelAli: ["Jebel Ali", "जेबेल अली", "جبل علي", "杰贝阿里"], abuDhabi: ["Abu Dhabi", "अबू धाबी", "أبوظبي", "阿布扎比"],
  sharjah: ["Sharjah", "शारजाह", "الشارقة", "沙迦"], alAin: ["Al Ain", "अल ऐन", "العين", "艾因"],
};

export const UI = {
  say: ["What is the crane doing?", "क्रेन में क्या हो रहा है?", "ماذا يحدث للرافعة؟", "起重机怎么了？"],
  hint: ["Type it in your own words", "अपने शब्दों में लिखें", "اكتبها بكلماتك", "用自己的话说"],
  ask: ["Find the part", "पार्ट ढूँढो", "ابحث عن القطعة", "查找零件"],
  speak: ["Speak", "बोलें", "تحدث", "语音"], listening: ["Listening", "सुन रहा है", "أستمع", "正在听"],
  or: ["Or choose one", "या एक चुनें", "أو اختر واحدة", "或直接选择"],
  unclear: ["I am not sure what you mean. Is it one of these?", "समझ नहीं आया। क्या इनमें से कोई है?", "لم أفهم تماماً. هل هي واحدة من هذه؟", "没听懂，是下面哪一种？"],
  site: ["From the site", "साइट से", "من الموقع", "现场报告"],
  yes: ["Yes", "हाँ", "نعم", "是"], no: ["No", "नहीं", "لا", "否"], unsure: ["Not sure", "पता नहीं", "لست متأكداً", "不确定"],
  back: ["Undo", "वापस", "تراجع", "撤销"], mine: ["I will answer", "मैं जवाब दूँगा", "سأجيب أنا", "我来回答"], watch: ["Watch", "देखें", "شاهد", "自动演示"],
  left: ["parts in the air", "पार्ट हवा में", "قطع في الهواء", "个零件悬空"], one: ["part in the air", "पार्ट हवा में", "قطعة في الهواء", "个零件悬空"],
  sure: ["sure", "पक्का", "متأكد", "把握"], take: ["Take this part", "यह पार्ट ले जाएँ", "خذ هذه القطعة", "带上这个零件"], likely: ["Most likely this part", "सबसे ज़्यादा शक इस पर", "الأرجح هذه القطعة", "最可能是这个零件"],
  noPart: ["No part needed", "कोई पार्ट नहीं चाहिए", "لا حاجة لقطعة", "不需要零件"],
  stock: ["in stock in", "स्टॉक में:", "متوفر في", "库存于"], road: ["min by road", "मिनट सड़क से", "دقيقة بالطريق", "分钟车程"],
  safe: ["Lower the load and stop the engine first.", "पहले लोड नीचे रखें और इंजन बंद करें।", "أنزل الحمل وأوقف المحرك أولاً.", "先放下重物并关闭发动机。"],
  again: ["Another fault", "दूसरी खराबी", "عطل آخر", "换一个故障"], copy: ["Copy job card", "जॉब कार्ड कॉपी करें", "انسخ بطاقة العمل", "复制工单"], copied: ["Copied", "कॉपी हो गया", "تم النسخ", "已复制"],
  office: ["The office gets it in English", "ऑफ़िस को यह अंग्रेज़ी में मिलता है", "يصل إلى المكتب بالإنجليزية", "办公室收到英文工单"],
  apart: ["Take it apart", "इसे खोलें", "فككها", "拆开看看"],
} satisfies Record<string, Four>;
export type Word = keyof typeof UI;

/** Small ideas that a sentence can contain, each with word beginnings in the four languages. */
const IDEAS: Record<string, string[]> = {
  hook: ["hook", "rope", "winch", "hoist", "load", "हुक", "रस्सी", "लोड", "خطاف", "حبل", "حمل", "吊钩", "钩", "钢丝绳"],
  boom: ["boom", "arm", "jib", "बूम", "आर्म", "ذراع", "吊臂", "臂"],
  leg: ["leg", "outrigger", "stabil", "jack", "foot", "लेग", "पैर", "आउटरिगर", "رجل", "أرجل", "支腿", "腿"],
  number: ["number", "display", "screen", "reading", "meter", "shows", "weight", "नंबर", "स्क्रीन", "रीडिंग", "वज़न", "वजन", "رقم", "شاشة", "قراءة", "وزن", "显示", "数字", "屏幕", "重量", "载荷"],
  wrong: ["wrong", "incorrect", "false", "strange", "jump", "ग़लत", "गलत", "خاط", "خطأ", "غلط", "不对", "错", "不准"],
  turn: ["turn", "slew", "rotat", "swing", "spin", "घूम", "घुम", "تدور", "دوران", "يدور", "转", "回转"],
  all: ["everything", "all", "whole", "movement", "सब", "पूरी", "كل", "الجميع", "所有", "全部", "都"],
  slow: ["slow", "weak", "power", "lazy", "धीम", "धीरे", "कमज़ोर", "بطي", "ضعيف", "ببطء", "慢", "无力"],
  hot: ["hot", "heat", "warm", "noon", "summer", "गर्म", "गर्मी", "حر", "ساخن", "热"],
  down: ["down", "drop", "fall", "sink", "lower", "slip", "creep", "नीचे", "गिर", "धँस", "ينزل", "تنزل", "يسقط", "يهبط", "تهبط", "نزول", "下"],
  self: ["itself", "alone", "own", "अपने", "وحد", "نفس", "自己", "自动"],
  up: ["up", "lift", "raise", "ऊपर", "उठ", "يرتفع", "يرفع", "رفع", "升", "上", "起"],
  stuck: ["not", "stuck", "cannot", "wont", "cant", "dont", "doesnt", "stop", "nothing", "नहीं", "अटक", "बंद", "لا", "عالق", "توقف", "不", "卡"],
  shake: ["shak", "vibrat", "judder", "jerk", "trembl", "noise", "हिल", "काँप", "कांप", "झटक", "يهتز", "اهتزاز", "يرتجف", "抖", "晃", "振"],
  out: ["out", "extend", "long", "telescop", "बाहर", "लंबा", "تمديد", "يمتد", "يطول", "伸"],
};
const SIGNS: Record<Fault, Record<string, number>> = {
  hookStuck: { hook: 2, up: 2, stuck: 2, down: -1.5, boom: -1, wrong: -1 }, hookDrops: { hook: 2, down: 2.5, self: 1, stuck: -0.5, up: -1, boom: -1.5, leg: -2 },
  boomSinks: { boom: 2.5, down: 2.5, self: 1, shake: -2, hook: -0.5 }, boomShakes: { boom: 2, shake: 3, out: 1.5, down: -1 },
  slow: { slow: 3, hot: 1.5, all: 1.5, leg: -2, down: -1 }, noTurn: { turn: 3.5, stuck: 1.5, boom: -0.5 },
  legSinks: { leg: 3.5, down: 1.5, slow: 0.5 }, wrongLoad: { number: 2.5, wrong: 2.5, hook: 0.5, down: -1, up: -1 },
};
const plain = (text: string) => text.toLowerCase().normalize("NFC").replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/['’]/g, "");
/** One wrong, missing or extra letter is fine in a longer Latin word. */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1 || (a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
const bare = (w: string) => w.replace(/^(وال|بال|ال|و|ب|ل)/, "");
/** Exact word beginnings come first. Only a word that fits nowhere is checked for a typing mistake. */
function ideas(text: string) {
  const words = plain(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean), found = new Set<string>(), used = new Set<string>();
  const each = (fits: (word: string, stem: string, latin: boolean) => boolean, from: string[]) => {
    for (const [idea, stems] of Object.entries(IDEAS)) for (const stem of stems.map(plain)) for (const w of from) if (fits(w, stem, /^[a-z]+$/.test(stem))) { found.add(idea); used.add(w); }
  };
  each((w, stem, latin) => (latin ? (stem.length <= 3 ? w === stem : w.startsWith(stem)) : /[\u4e00-\u9fff]/.test(stem) ? w.includes(stem) : w.startsWith(stem) || bare(w).startsWith(stem)), words);
  each((w, stem, latin) => latin && stem.length >= 4 && near(w, stem), words.filter((w) => !used.has(w)));
  return found;
}
/** Which fault someone describes. `fault` is null when two readings are too close or nothing fits. */
export function understand(text: string): { fault: Fault | null; near: Fault[] } {
  const found = ideas(text), list = (Object.keys(SIGNS) as Fault[]).map((f) => [f, Object.entries(SIGNS[f]).reduce((n, [idea, w]) => n + (found.has(idea) ? w : 0), 0)] as const).sort((a, b) => b[1] - a[1]);
  return { fault: list[0][1] >= 3 && list[0][1] - list[1][1] >= 0.5 ? list[0][0] : null, near: list.filter(([, n]) => n > 0).slice(0, 3).map(([f]) => f) };
}
