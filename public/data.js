// زرعة — reference data (general guidance; always confirm with local extension/labels)
const CROPS = [
 {name:'بطاطس',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/Potato_field_in_Aoya%2C_Tottori%28shared_place_for_Anti-nuclear_power_plant%29.jpg/960px-Potato_field_in_Aoya%2C_Tottori%28shared_place_for_Anti-nuclear_power_plant%29.jpg',type:'خضار',season:'شتوي/نيلي',plant:'سبتمبر–أكتوبر ويناير–فبراير',days:110,harvest:'بعد ١٠٠–١٢٠ يوم',seed:'تقاوي ٧٥٠–١٠٠٠ كجم/فدان',notes:'عزيق وترديم، ري منتظم بدون تغريق، وقف الري قبل الحصاد بأسبوعين، احذر الندوة المتأخرة.'},
 {name:'طماطم',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Tomato_plant_2026_G2.jpg/960px-Tomato_plant_2026_G2.jpg',type:'خضار',season:'شتوي/صيفي',plant:'شتالات أغسطس–سبتمبر وفبراير–مارس',days:120,harvest:'بعد ٩٠–١٢٠ يوم من الشتل',seed:'شتالات ٤٠٠٠–٦٠٠٠/فدان',notes:'تسنيد أو تعريش، ري بالتنقيط أفضل، كالسيوم ضد عفن الطرف الزهري، احذر التوتا أبسلوتا.'},
 {name:'خيار',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/9/96/ARS_cucumber.jpg/960px-ARS_cucumber.jpg',type:'خضار',season:'صيفي/نيلي',plant:'فبراير–أبريل ويوليو–أغسطس',days:70,harvest:'بعد ٤٥–٦٠ يوم',seed:'بذرة ١–١.٥ كجم/فدان',notes:'تعريش، ري خفيف متكرر، جمع كل يومين، احذر البياض الدقيقي والمن.'},
 {name:'بصل',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Mixed_onions.jpg/960px-Mixed_onions.jpg',type:'خضار',season:'شتوي',plant:'شتالات نوفمبر–ديسمبر',days:150,harvest:'بعد ١٤٠–١٦٠ يوم',seed:'شتالات ١٢٠–١٥٠ ألف/فدان',notes:'وقف الري قبل الحصاد ٣ أسابيع للتسوية، احذر التربس والبياض الزغبي.'},
 {name:'ثوم',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Allium_sativum_Woodwill_1793.jpg/960px-Allium_sativum_Woodwill_1793.jpg',type:'خضار',season:'شتوي',plant:'سبتمبر–أكتوبر',days:180,harvest:'بعد ١٧٠–١٩٠ يوم',seed:'فصوص ٢٥٠–٣٥٠ كجم/فدان',notes:'ري منتظم أول الموسم ثم تقليل قبل الحصاد، احذر الصدأ.'},
 {name:'فلفل',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Green-Yellow-Red-Pepper-2009.jpg/960px-Green-Yellow-Red-Pepper-2009.jpg',type:'خضار',season:'صيفي',plant:'شتالات فبراير–مارس',days:130,harvest:'بعد ٩٠–١٢٠ يوم',seed:'شتالات ٨٠٠٠–١٠٠٠٠/فدان',notes:'حساس للملوحة، كالسيوم منتظم، احذر الذبابة البيضاء والفيروسات.'},
 {name:'باذنجان',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Solanum_melongena_24_08_2012_%281%29.JPG/960px-Solanum_melongena_24_08_2012_%281%29.JPG',type:'خضار',season:'صيفي',plant:'شتالات فبراير–أبريل',days:140,harvest:'بعد ٩٠–١٢٠ يوم',seed:'شتالات ٤٠٠٠–٦٠٠٠/فدان',notes:'جمع مستمر، احذر حفار الساق والعنكبوت الأحمر.'},
 {name:'كوسة',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/CSA-Striped-Zucchini.jpg/960px-CSA-Striped-Zucchini.jpg',type:'خضار',season:'صيفي/نيلي',plant:'فبراير–مارس ويوليو–أغسطس',days:60,harvest:'بعد ٤٠–٥٥ يوم',seed:'بذرة ١.٥–٢ كجم/فدان',notes:'جمع يومي للثمار الصغيرة، احذر البياض الدقيقي وذبابة الثمار.'},
 {name:'قمح',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a3/Vehn%C3%A4pelto_6.jpg/960px-Vehn%C3%A4pelto_6.jpg',type:'محصول حقلي',season:'شتوي',plant:'نوفمبر–ديسمبر',days:160,harvest:'بعد ١٥٠–١٧٠ يوم',seed:'تقاوي ٦٠–٧٥ كجم/فدان',notes:'رية المحاياة مهمة، تسميد أزوتي على دفعات، احذر الصدأ الأصفر.'},
 {name:'أرز',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/20201102.Hengnan.Hybrid_rice_Sanyou-1.6.jpg/960px-20201102.Hengnan.Hybrid_rice_Sanyou-1.6.jpg',type:'محصول حقلي',season:'صيفي',plant:'مايو–يونيو (مشتل ثم شتل)',days:140,harvest:'بعد ١٣٠–١٥٠ يوم',seed:'تقاوي ٤٠–٦٠ كجم/فدان',notes:'غمر مائي منظم وتجفيف قبل الحصاد، زنك ضد الاصفرار، احذر دودة ورق القطن.'},
 {name:'ذرة شامية',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c0/Field%2C_corn%2C_Liechtenstein%2C_Mountains%2C_Alps%2C_Vaduz%2C_sky%2C_clouds%2C_landscape.jpg/960px-Field%2C_corn%2C_Liechtenstein%2C_Mountains%2C_Alps%2C_Vaduz%2C_sky%2C_clouds%2C_landscape.jpg',type:'محصول حقلي',season:'صيفي/نيلي',plant:'مايو–يونيو ويوليو',days:115,harvest:'بعد ١١٠–١٢٠ يوم',seed:'تقاوي ١٠–١٢ كجم/فدان',notes:'خف على نباتين بالجورة، أزوت على دفعات، احذر دودة الحشد الخريفية.'},
 {name:'برسيم',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/2014_Alfalfa_Field%2C_Clover_Leaf_Ranch_-_panoramio.jpg/960px-2014_Alfalfa_Field%2C_Clover_Leaf_Ranch_-_panoramio.jpg',type:'علف',season:'شتوي',plant:'سبتمبر–أكتوبر',days:200,harvest:'حشات كل ٢٥–٣٥ يوم',seed:'تقاوي ١٥–٢٠ كجم/فدان',notes:'تلقيح بكتيري، ري بعد كل حشة، احذر دودة ورق القطن والحامول.'},
 {name:'فول بلدي',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/-2020-10-27_Young_Broad_bean_plant_%28Vicia_faba%29%2C_Trimingham_%281%29.JPG/960px--2020-10-27_Young_Broad_bean_plant_%28Vicia_faba%29%2C_Trimingham_%281%29.JPG',type:'محصول حقلي',season:'شتوي',plant:'نوفمبر',days:150,harvest:'بعد ١٤٠–١٦٠ يوم',seed:'تقاوي ٣٠–٤٥ كجم/فدان',notes:'تلقيح بكتيري، احذر الهالوك والصدأ والمن الأسود.'},
 {name:'قطن',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Cotton_Plant_in_Bhopal_003.jpg/960px-Cotton_Plant_in_Bhopal_003.jpg',type:'محصول حقلي',season:'صيفي',plant:'مارس–أبريل',days:200,harvest:'بعد ١٨٠–٢١٠ يوم',seed:'تقاوي ٢٠–٣٠ كجم/فدان',notes:'خف وخربشة، ري بحساب بدون تعطيش وقت التزهير، احذر ديدان اللوز.'},
 {name:'عنب',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/Grapes%2C_Rostov-on-Don%2C_Russia.jpg/960px-Grapes%2C_Rostov-on-Don%2C_Russia.jpg',type:'فاكهة',season:'مستديم',plant:'شتالات يناير–فبراير',days:365,harvest:'يونيو–أغسطس حسب الصنف',seed:'شتالات حسب مسافات الزراعة',notes:'تقليم شتوي، برنامج رش وقائي للبياض، ري بالتنقيط وتقليل قبل النضج.'},
 {name:'مانجو',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/Mangos_-_single_and_halved.jpg/960px-Mangos_-_single_and_halved.jpg',type:'فاكهة',season:'مستديم',plant:'شتالات مارس–أبريل أو سبتمبر',days:365,harvest:'يوليو–سبتمبر حسب الصنف',seed:'شتالات مطعومة حسب المسافة',notes:'حماية من الصقيع والرياح، رش بورون وكالسيوم، احذر ذبابة الفاكهة والعفن الهبابي.'},
 {name:'موالح (برتقال)',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Oranges_-_whole-halved-segment.jpg/960px-Oranges_-_whole-halved-segment.jpg',type:'فاكهة',season:'مستديم',plant:'شتالات فبراير–مارس',days:365,harvest:'نوفمبر–فبراير حسب الصنف',seed:'شتالات مطعومة حسب المسافة',notes:'تسميد متوازن وحديد مخلبي، احذر صانعات الأنفاق وذبابة الفاكهة.'},
 {name:'زيتون',img:'https://upload.wikimedia.org/wikipedia/commons/8/84/Olivesfromjordan.jpg',type:'فاكهة',season:'مستديم',plant:'شتالات فبراير–مارس',days:365,harvest:'سبتمبر–نوفمبر',seed:'شتالات حسب المسافة',notes:'يتحمل الجفاف والملوحة نسبيًا، تقليم سنوي، احذر ذبابة ثمار الزيتون.'},
 {name:'نخيل بلح',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/Dates005.jpg/960px-Dates005.jpg',type:'فاكهة',season:'مستديم',plant:'فسائل فبراير–مارس',days:365,harvest:'أغسطس–أكتوبر حسب الصنف',seed:'فسائل أو بنت جورة',notes:'تلقيح يدوي، خف وتكميم العراجين، احذر سوسة النخيل الحمراء.'},
 {name:'فراولة',img:'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Garden_strawberry_%28Fragaria_%C3%97_ananassa%29_single2.jpg/960px-Garden_strawberry_%28Fragaria_%C3%97_ananassa%29_single2.jpg',type:'فاكهة',season:'شتوي',plant:'شتالات سبتمبر–أكتوبر',days:150,harvest:'ديسمبر–أبريل',seed:'شتالات ٢٠–٢٥ ألف/فدان',notes:'ملش بلاستيك، ري بالتنقيط، احذر العفن الرمادي والأكاروس.'},
];

const AZKAR = {
 morning:{title:'أذكار الصباح',items:[
  {t:'أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير',n:1,s:'رواه مسلم'},
  {t:'اللهم بك أصبحنا، وبك أمسينا، وبك نحيا، وبك نموت، وإليك النشور',n:1,s:'رواه الترمذي'},
  {t:'سيد الاستغفار: اللهم أنت ربي لا إله إلا أنت، خلقتني وأنا عبدك، وأنا على عهدك ووعدك ما استطعت، أعوذ بك من شر ما صنعت، أبوء لك بنعمتك عليّ، وأبوء بذنبي فاغفر لي، فإنه لا يغفر الذنوب إلا أنت',n:1,s:'رواه البخاري'},
  {t:'رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا',n:3,s:'رواه أبو داود'},
  {t:'بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم',n:3,s:'رواه الترمذي'},
  {t:'سبحان الله وبحمده',n:100,s:'رواه مسلم'},
  {t:'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير',n:10,s:'متفق عليه'},
  {t:'اللهم إني أسألك علمًا نافعًا، ورزقًا طيبًا، وعملًا متقبلًا',n:1,s:'رواه ابن ماجه'},
 ]},
 evening:{title:'أذكار المساء',items:[
  {t:'أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير',n:1,s:'رواه مسلم'},
  {t:'اللهم بك أمسينا، وبك أصبحنا، وبك نحيا، وبك نموت، وإليك المصير',n:1,s:'رواه الترمذي'},
  {t:'أعوذ بكلمات الله التامات من شر ما خلق',n:3,s:'رواه مسلم'},
  {t:'بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم',n:3,s:'رواه الترمذي'},
  {t:'رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا',n:3,s:'رواه أبو داود'},
  {t:'سبحان الله وبحمده',n:100,s:'رواه مسلم'},
  {t:'حسبي الله لا إله إلا هو، عليه توكلت وهو رب العرش العظيم',n:7,s:'رواه أبو داود'},
 ]}
};

const SURAHS = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];

const PEST_GUIDE = [
 {k:['ندوة متأخرة','لفحة متأخرة','بقع مائية','بطاطس','طماطم'],d:'الندوة المتأخرة (فيتوفثورا)',a:'مواد فعالة شائعة: ميتالاكسيل + مانكوزيب، سيموكسانيل، بروباموكارب',phi:'حسب ملصق المنتج (غالبًا ٧–١٤ يوم)',p:'ريدوميل جولد بلس (ميتالاكسيل-إم + مانكوزيب) — بدائل: أكروبات MZ، بريفيكور إنرجي',tip:'رش وقائي قبل انتشارها، قلّل بلل الأوراق، وبدّل المجموعات ضد المقاومة.'},
 {k:['بياض دقيقي','بودرة بيضاء','مسحوق أبيض'],d:'البياض الدقيقي',a:'مواد فعالة شائعة: كبريت ميكروني، تراياديميفون، أزوكسي ستروبين',phi:'حسب ملصق المنتج',p:'توباس 100 EC (بينكونازول) — بدائل: دومارك (تيتراكونازول)، كبريت ميكروني (سوريل)',tip:'حسّن التهوية وقلّل التسميد الأزوتي الزائد.'},
 {k:['من','حشرات صغيرة خضراء','لزوجة','ندوة عسلية'],d:'المن',a:'مواد فعالة شائعة: إيميداكلوبريد، أسيتاميبريد، صابون بوتاسي',phi:'حسب ملصق المنتج (غالبًا ٣–٧ أيام)',p:'موسبيلان 20% SP (أسيتاميبريد) — بدائل: كونفيدور (إيميداكلوبريد)، تشيس (بيميتروزين)',tip:'راقب النمل والأعداء الحيوية، ورش الصبح بدري.'},
 {k:['عنكبوت','أكاروس','نقط صفراء','شبكة'],d:'العنكبوت الأحمر (الأكاروس)',a:'مواد فعالة شائعة: أبامكتين، فينبيروكسيمات، سبيروديكلوفين',phi:'حسب ملصق المنتج',p:'فيرتيميك 1.8% EC (أبامكتين) — بدائل: أورتوس (فينبيروكسيمات)، إنفيدور (سبيروديكلوفين)',tip:'غطِّ السطح السفلي للورقة، وبدّل المواد الفعالة.'},
 {k:['دودة','يرقة','ثقوب','حشد'],d:'الديدان (حسب المحصول: حشد/لوز/ورق قطن)',a:'مواد فعالة شائعة: إيمامكتين بنزوات، سبينوساد، كلورانترانيليبرول',phi:'حسب ملصق المنتج',p:'بروكليم 5% SG (إيمامكتين بنزوات) — بدائل: كوراجين (كلورانترانيليبرول)، سبينتور (سبينوساد)',tip:'افحص قلب النبات، والرش المبكر على الأطوار الصغيرة أنجح.'},
 {k:['ذبابة بيضاء','ذبابه بيضاء','حشرات بيضاء تطير'],d:'الذبابة البيضاء',a:'مواد فعالة شائعة: إيميداكلوبريد، بيريبروكسيفين، سبirotetramat'.replace('سبiro','سبيرو'),phi:'حسب ملصق المنتج',p:'موسبيلان 20% SP (أسيتاميبريد) — بدائل: أدميرال (بيريبروكسيفين)، موفينتو (سبيروتيترامات)',tip:'مصائد صفراء لاصقة للرصد، ونظّف الحشائش حول الحقل.'},
 {k:['صدأ','بثرات برتقالية','مسحوق برتقالي'],d:'الصدأ',a:'مواد فعالة شائعة: بروبيكونازول، تيبوكونازول، أزوكسي ستروبين',phi:'حسب ملصق المنتج',p:'أميستار توب (أزوكسي ستروبين + ديفينوكونازول) — بدائل: فوليكور (تيبوكونازول)، ناتيفو',tip:'أصناف مقاومة ومواعيد زراعة مناسبة تقلل الإصابة.'},
 {k:['ذبول','اصفرار','ذبلان'],d:'ذبول (قد يكون فطريًا/بكتيريًا أو عطش/ملوحة)',a:'لا ترش قبل التشخيص: افحص الجذور والساق والري والملوحة أولًا',phi:'—',p:'ما ترشش قبل التأكيد؛ لو ثبت ذبول فطري فوساريومي جرّب توبسين إم 70% WP (ثيوفانات ميثيل) حسب الملصق',tip:'اقطع الساق طوليًا: تلون الأوعية يشير لذبول وعائي؛ راجع مهندسًا أو معملًا للتأكيد.'},
];

const JOBS_LINKS = [
 {t:'وظائف مهندس زراعي — فرصنا',u:'https://www.bing.com/search?q=site%3Aforasna.net+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A',s:'فرصنا'},
 {t:'وظائف زراعة — وظف',u:'https://wuzzuf.net/search/jobs/?q=agricultural%20engineer',s:'Wuzzuf'},
 {t:'وظائف مهندس زراعي — LinkedIn',u:'https://www.linkedin.com/jobs/search/?keywords=agricultural%20engineer&location=Egypt',s:'LinkedIn'},
 {t:'وظائف استزراع سمكي — LinkedIn',u:'https://www.linkedin.com/jobs/search/?keywords=aquaculture&location=Egypt',s:'LinkedIn'},
 {t:'وظائف زراعة — مرجان',u:'https://www.bing.com/search?q=site%3Amorgan-ksa.com+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A+%D9%85%D8%B5%D8%B1',s:'مرجان'},
 {t:'وظائف — يللا شغل',u:'https://www.bing.com/search?q=site%3Ayalla-teb.com+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A',s:'يللا شغل'},
];

// Job source cards: real platforms, live filtered searches (no invented listings)
const JOBS_CARDS = [
 {t:'مهندس زراعي — فرصنا',org:'منصة فرصنا',place:'مصر كلها',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:true,role:'engineer',
  summary:'إعلانات مهندسين زراعيين في الإنتاج ومحطات الفرز والتعبئة والمزارع، وفيها فلتر خبرة يساعد حديثي التخرج يوصلوا للمناسب بسرعة.',
  req:'بكالوريوس زراعة؛ راجع شرط الخبرة والسكن والمواصلات في كل إعلان قبل التقديم.',
  u:'https://www.bing.com/search?q=site%3Aforasna.net+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A',freshUrl:'https://www.bing.com/search?q=site%3Aforasna.net+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A+%D8%AD%D8%AF%D9%8A%D8%AB+%D8%A7%D9%84%D8%AA%D8%AE%D8%B1%D8%AC',s:'فرصنا'},
 {t:'مهندس زراعي — Wuzzuf وظف',org:'منصة Wuzzuf',place:'مصر كلها',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:true,role:'engineer',
  summary:'وظائف شركات زراعية وأغذية بوصف وظيفي مفصل ومتطلبات واضحة، وفلتر سنوات الخبرة بيبين المناسب لحديثي التخرج.',
  req:'بكالوريوس زراعة غالبًا؛ بعض الإعلانات تطلب خبرة إنتاج أو جودة — اقرأ المتطلبات كويس.',
  u:'https://wuzzuf.net/search/jobs/?q=agricultural%20engineer',freshUrl:'https://wuzzuf.net/search/jobs/?q=agricultural%20engineer%20fresh%20graduate',s:'Wuzzuf'},
 {t:'مهندس زراعي — LinkedIn',org:'LinkedIn Jobs',place:'مصر',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:true,role:'engineer',
  summary:'إعلانات شركات كبيرة ومزارع تصدير واستزراع سمكي، وتقدر تفلتر بمستوى الخبرة Entry level لحديثي التخرج.',
  req:'بكالوريوس زراعة وبروفايل LinkedIn محدث؛ الإنجليزي ميزة في شركات التصدير.',
  u:'https://www.linkedin.com/jobs/search/?keywords=agricultural%20engineer&location=Egypt',freshUrl:'https://www.linkedin.com/jobs/search/?keywords=agricultural%20engineer%20fresh%20graduate&location=Egypt&f_E=1%2C2',s:'LinkedIn'},
 {t:'استزراع سمكي وأكوابونيك — LinkedIn',org:'LinkedIn Jobs',place:'مصر',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:false,role:'engineer',
  summary:'فرص مزارع سمكية وأكوابونيك ودعم فني، مناسبة للي مشروع تخرجه أو تدريبه في الاستزراع السمكي.',
  req:'خلفية استزراع سمكي/أكوابونيك؛ بعضها يفضل خبرة مزرعة سابقة.',
  u:'https://www.linkedin.com/jobs/search/?keywords=aquaculture&location=Egypt',freshUrl:'https://www.linkedin.com/jobs/search/?keywords=aquaculture%20fresh%20graduate&location=Egypt&f_E=1%2C2',s:'LinkedIn'},
 {t:'وظائف زراعة — مرجان',org:'منصة مرجان',place:'مصر كلها',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:true,role:'both',
  summary:'إعلانات مزارع ومحطات تعبئة للمهندسين والفنيين والعمال، والتقديم غالبًا ببيانات بسيطة من غير CV طويل.',
  req:'راجع مكان العمل والسكن والورديات في الإعلان؛ لا تدفع أي رسوم تقديم أبدًا.',
  u:'https://www.bing.com/search?q=site%3Amorgan-ksa.com+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A+%D9%85%D8%B5%D8%B1',freshUrl:'https://www.bing.com/search?q=site%3Amorgan-ksa.com+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A+%D9%85%D8%B5%D8%B1+%D8%AD%D8%AF%D9%8A%D8%AB+%D8%A7%D9%84%D8%AA%D8%AE%D8%B1%D8%AC',s:'مرجان'},
 {t:'وظائف زراعة وعمال — يللا شغل',org:'منصة يللا شغل',place:'مصر كلها',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:true,role:'both',
  summary:'فرص مهندسين حديثي التخرج وفنيين وعمال مزارع ومحطات فرز، بفورم تقديم سريع.',
  req:'بياناتك الأساسية؛ اتأكد من هوية الشركة قبل إرسال أي مستندات حساسة.',
  u:'https://www.bing.com/search?q=site%3Ayalla-teb.com+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A',freshUrl:'https://www.bing.com/search?q=site%3Ayalla-teb.com+%D9%85%D9%87%D9%86%D8%AF%D8%B3+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A+%D8%AD%D8%AF%D9%8A%D8%AB+%D8%A7%D9%84%D8%AA%D8%AE%D8%B1%D8%AC',s:'يللا شغل'},
 {t:'عامل/فني مزرعة ومحطة تعبئة — فرصنا',org:'منصة فرصنا',place:'مصر كلها',date:'ابحث الآن — إعلانات محدثة على المصدر',fresh:true,role:'worker',
  summary:'شغل عمال وفنيين في المزارع ومحطات الفرز والتعبئة، وكتير منها بسكن ومواصلات ووجبة.',
  req:'لا يشترط مؤهل عالٍ غالبًا؛ راجع السكن والورديات والأجر في الإعلان.',
  u:'https://www.bing.com/search?q=site%3Aforasna.net+%D8%B9%D8%A7%D9%85%D9%84+%D8%B2%D8%B1%D8%A7%D8%B9%D9%8A',freshUrl:'https://www.bing.com/search?q=site%3Aforasna.net+%D8%B9%D8%A7%D9%85%D9%84+%D9%85%D8%B2%D8%B1%D8%B9%D8%A9',s:'فرصنا'},
];
