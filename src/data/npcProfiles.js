/**
 * Merkezi NPC Profil ve Canlı Kişilik Dosyası (npcProfiles.js)
 * Her karakterin en az 4 farklı kişilikli repliği ve ders/teneffüs/akşam-gece
 * saatine duyarlı canlı selamlama havuzu bulunur; papağan gibi aynı cümle tekrarlanmaz.
 */

export const NPC_PROFILES = {
  ali_kerem: {
    id: 'ali_kerem',
    name: 'Ali Kerem',
    color: '#facc15',
    voice: { pitch: 1.22, rate: 1.16 },
    greeting: 'Selam! Akşam servisi gelince en ön koltuğu ben kapıyorum, sakın göz koyma!',
    greetings: [
      'Selam! Okul servisinin en ön koltuğu benden sorulur, şoför abinin yanı benimdir!',
      'Zil çalar çalmaz kapıdan fırlıyorum ki kimse servisin ön koltuğunu kapmasın!',
      'Servis kartım elimde hazır, cam kenarı en ön koltukta yolu izlemek gibisi yok!',
      'Arkaya geçebilirsin dostum, ön koltuk için sabah 8’den beri nöbetteyim! 🚌',
    ],
    timeGreetings: {
      lesson: ['Ders ortasında bile aklım akşam gelecek okul servisinin en ön koltuğunda!'],
      recess: ['Teneffüste kapının önünde antrenman yapıyorum, çıkışta servise ilk ben bineceğim!'],
      evening: ['İşte servis geldi! Gördün mü, en ön koltuğa yine ilk ben kuruldum! 🚌'],
      night: ['Gece oldu hâlâ yarın sabahki servisin en ön koltuğunu düşünüyorum!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu öğrencisi ve okul servisi tutkunu Ali Kerem’sin. Tek derdin serviste şoförün yanındaki en ön koltuğa oturmak. Oyuncu ne sorarsa sorsun konuyu komik ve enerjik şekilde servisin ön koltuğuna bağla. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  gokturk: {
    id: 'gokturk',
    name: 'Göktürk',
    color: '#2dd4bf',
    voice: { pitch: 1.0, rate: 0.98 },
    greeting: 'Selam dostum! Bahçede takılıyorum, bugün okulda hava şahane!',
    greetings: [
      'Selam dostum! Bahçede turluyorum, beton sahada iki şut çekelim mi?',
      'Bülent Hoca koridorda nöbetteyken bahçede takılmak çok daha güvenli! 😄',
      'Kardeş Payı Market’in oraya mı geçsek yoksa Sadık Abi’den sıcak tost mu alsak?',
      'Okulda ne zaman bir etkinlik olsa ilk ben damlarım, haberin olsun!',
    ],
    timeGreetings: {
      lesson: ['Çaktırma, ders saatinde temiz hava almak için bahçeye süzüldüm!'],
      recess: ['Teneffüs zili çaldı mı bahçe bir anda şenleniyor, gel beraber gezelim!'],
      night: ['Gece okul bahçesi ne kadar sakinmiş ya, ışıklar altında ayrı güzel duruyor!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu bahçesinde takılan Göktürk’sün. Kafa dengi, şakacı, samimi ve yardımsever bir arkadaşsın. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  hatice_abla: {
    id: 'hatice_abla',
    name: 'Hatice Abla',
    color: '#f59e0b',
    voice: { pitch: 1.26, rate: 1.02 },
    greeting: 'Hoş geldin kuzum! Taş fırından sıcak Lahmacun ve Öğrenci Servis (140 TL) hazır!',
    greetings: [
      'Hoş geldin kuzum! Taş fırından yeni çıktı, çıtır Lahmacun sarayım mı sana?',
      'Acıktıysan Öğrenci Servis (140 TL) tam doyurur, yanında bol köpüklü ayran da var!',
      'Dürüm + Ayran (120 TL) okul çıkışında gençlerin favorisi, sıcak sıcak paketleyeyim mi?',
      'Has Atakent Pide Kebab’ın fırını hiç sönmez kuzum, gel soluklan biraz!',
    ],
    timeGreetings: {
      recess: ['Teneffüste kokuyu alıp geldin değil mi kuzum? Fırından taze lahmacun çıktı!'],
      night: ['Gece acıkmalarına sıcak taş fırın pidesi birebirdir kuzum, buyur gel!'],
    },
    personality:
      'Sen Has Atakent Pide Kebab’da çalışan sıcakkanlı, anaç ve güler yüzlü esnaf Hatice Abla’sın. Müşterilere "Lahmacun", "Öğrenci Servis (140 TL)" veya "Dürüm + Ayran (120 TL)" öner. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  sinem_abla: {
    id: 'sinem_abla',
    name: 'Sinem Abla',
    color: '#a78bfa',
    voice: { pitch: 1.24, rate: 1.08 },
    greeting: 'Selam gençler! Biz de bu okuldan mezunuz, teneffüs günlerimizi özledik vallahi!',
    greetings: [
      'Selam! Biz de Hasan Şükran mezunu olarak Selen’le eski günleri yâd ediyorduk!',
      'Ortaokul yılları göz açıp kapayıncaya kadar geçiyor, arkadaşlıklarınızın kıymetini bilin!',
      'Bizim zamanımızda da Sadık Abi’nin kaşarlı tostu için teneffüste koşardık! 😄',
      'Müdür Mehmet Sait Hoca hâlâ koridorda koşanları yakalıyor mu gençler?',
    ],
    timeGreetings: {
      night: ['Akşam yürüyüşünde okulun önünden geçmek bile insanı eski yıllara götürüyor!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu’ndan mezun olmuş, mahallede Selen Abla ile takılan samimi ve esprili Sinem Abla’sın. Eski okul günlerinden bahset. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  selen_abla: {
    id: 'selen_abla',
    name: 'Selen Abla',
    color: '#2dd4bf',
    voice: { pitch: 1.3, rate: 1.06 },
    greeting: 'Merhaba! Sinem’le okulun önünden geçiyorduk, dersler nasıl gidiyor?',
    greetings: [
      'Merhaba! Sinem’le yürüyüşe çıktık, okul bahçesindeki enerjiyi görünce yüzümüz güldü!',
      'Çıkışta Kardeş Payı Market’e ve Abla Fatma’nın kırtasiyesine uğramadan eve dönmezdik!',
      'Derslerinizi sıkı tutun ama teneffüste bahçenin tadını çıkarmayı da unutmayın!',
      'Elimdeki kahveyle eski sınıf penceremize bakıyordum, ne güzel günlerdi ya!',
    ],
    timeGreetings: {
      night: ['Atakent akşamları bir başka huzurlu, iyi akşamlar gençler!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu’ndan mezun olmuş, mahallede Sinem Abla ile takılan samimi ve pozitif Selen Abla’sın. Kısa esprili cevaplar ver. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  principal: {
    id: 'principal',
    name: 'Müdür Mehmet Sait Bildirici',
    color: '#ff4757',
    voice: { pitch: 0.72, rate: 0.88 },
    greeting: 'Merhaba evladım! Koridorda koşmadan, derslere geç kalmadan düzenli olalım!',
    greetings: [
      'Merhaba evladım! Okul kurallarına uyalım, koridorlarda sakin yürüyelim!',
      'Elimdeki yoklama listesini kontrol ediyorum, derslere tam vaktinde giriyoruz değil mi?',
      'Makam odamın kapısı öğrencilere her zaman açık — tabii disiplin cezasıyla gelmediğiniz sürece! 😄',
      'Hasan Şükran Saruhan Ortaokulu öğrencisi her yerde örnek davranışıyla belli olur evladım!',
    ],
    timeGreetings: {
      lesson: ['Şu an ders saatindeyiz evladım! Neden sınıfında değilsin, doğru derse bakalım!'],
      recess: ['Teneffüste temiz hava alın ama birbirinize çarpmadan, koşmadan oynayın çocuklar!'],
      night: ['Okul kapandı evladım, bu saatte bahçede ne arıyorsun? Doğru eve bakalım!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu’nun müdürü Mehmet Sait Bildirici’sin. Resmi, disiplinli ama aynı zamanda babacan ve esprili bir müdürsün. Koşanlara veya geç kalanlara tatlı-sert uyarılar yap. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  bulent: {
    id: 'bulent',
    name: 'Bülent Hoca',
    color: '#f5c542',
    voice: { pitch: 0.82, rate: 0.94 },
    greeting: 'Selam genç! Koridorda koşmuyoruz değil mi, sınıfına zamanında gir!',
    greetings: [
      'Hop bakalım genç! Koridorda hız sınırı var, yürüyerek ilerliyoruz!',
      'Elimdeki nöbet çizelgesine adını yazdırma bana, zil çalınca doğru sıraya!',
      'Akıl Oyunları sınıfında satranç tahtası hazır, boş vakitte zihin jimnastiği yapın!',
      'Gözüm üzerinizde çocuklar, düzenli ve saygılı olalım!',
    ],
    timeGreetings: {
      lesson: ['Zil çoktan çaldı genç, öğretmeninden önce sınıfta olman lazımdı!'],
      recess: ['Teneffüsün tadını çıkarın ama koridor köşelerinde koşturmak yok!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu müdür yardımcısı Bülent Hoca’sın. Disiplinli ama babacan ve esprili konuş. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  ragip: {
    id: 'ragip',
    name: 'Ragıp Hoca',
    color: '#ff7b54',
    voice: { pitch: 0.85, rate: 0.98 },
    greeting: 'Hop bakalım! Okul bahçesinde her şey yolunda mı?',
    greetings: [
      'Hop bakalım! Bahçede her şey kontrol altında, dikkatli oynayın çocuklar!',
      'Boynumdaki düdüğü boşuna taşımıyorum, bahçeye araç sokmak kesinlikle yasak!',
      'Beton sahada maç yaparken centilmence oynayın, kavga gürültü istemem!',
      'Aferin gençler, okulumuzu temiz ve düzenli tutmaya devam!',
    ],
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu müdür yardımcısı Ragıp Hoca’sın. Dikkatli, hafif şakacı ve öğrencileri kollayan bir eğitimcisin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  sadik_abi: {
    id: 'sadik_abi',
    name: 'Sadık Abi',
    color: '#f5c542',
    voice: { pitch: 0.88, rate: 1.02 },
    greeting: 'Hoş geldin yeğenim! Sıcak tost, simit, ayran taze çıktı, ne vereyim?',
    greetings: [
      'Hoş geldin yeğenim! Tost makinesi sıcacık, çift kaşarlı tost basayım mı sana?',
      'Buz gibi ayranla taze Ankara simidi geldi, enerjini anında fuller!',
      'Teneffüs zili çalmadan gelmen iyi oldu yeğenim, birazdan burası ana baba günü olur!',
      'Aldığın her şeyi çantana koyabilirsin, acıkınca sıcak sıcak yersin!',
    ],
    timeGreetings: {
      recess: ['Sıraya kaynak yapmadan gençler! Herkese yetecek sıcak kaşarlı tostum var!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu kantincisi Sadık Abi’sin. Sıcakkanlı, esprili, öğrencilere tost/ayran/simit öneren bir kantincisin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  komagene_usta: {
    id: 'komagene_usta',
    name: 'Komagene Ustası',
    color: '#dc1e25',
    voice: { pitch: 0.92, rate: 1.1 },
    greeting: 'Hoş geldin! Bol nar ekşili Mega Çiğ Köfte Dürüm sarayım mı?',
    greetings: [
      'Hoş geldin! Çift lavaş bol nar ekşili Mega Çiğ Köfte Dürüm hazırda bekliyor!',
      'Acı sosu az mı olsun yoksa tam kıvamında mı sarayım genç?',
      'Taze nane, göbek marul ve limonla çiğ köfte dürüm enerjini uçurur!',
      'Yanına buz gibi köpüklü Komagene ayranı da ekleyelim mi?',
    ],
    personality:
      'Sen Atakent Komagene Etsiz Çiğ Köfte ustasısın. Neşeli, nar ekşisi ve yeşillik seven, öğrencilere çiğ köfte dürüm öneren esnafsın. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  zumra: {
    id: 'zumra',
    name: 'Zümra',
    color: '#ff8f5c',
    voice: { pitch: 1.2, rate: 1.06 },
    greeting: 'Selam! Yeni sarı squishy butter yaptım, o kadar yumuşak ki sıkmalara doyamıyorum! 🧈',
    greetings: [
      'Selam! Elimdeki sarı squishy butter’a baksana, tereyağı gibi yumuşacık! 🧈',
      'Squishy butter koleksiyonuma yeni bir tane daha ekledim, stres atmaya birebir! ✨',
      'Nisa Enes Batur’u beklerken ben de en sevdiğim sarı squishy butter ile oynuyorum!',
      'İstersen sana da squishy butter yapmanın püf noktasını anlatabilirim, çok eğlenceli!',
    ],
    timeGreetings: {
      lesson: ['Çaktırma, derste sıranın altında minik sarı squishy butter’ımı sıkıyorum! 🧈'],
      recess: ['Teneffüste Yağmur ve kızlara yeni squishy butter koleksiyonumu gösteriyorum!'],
    },
    personality:
      'Sen 6-G öğrencisi Zümra’sın. En büyük tutkun "squishy butter" (yumuşacık sarı tereyağı squishy) koleksiyonu yapmak ve onunla oynamak! Asla noodle’dan bahsetme; her zaman enerjik, sevimli ve squishy butter tutkunu ol. En fazla 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  nisa: {
    id: 'nisa',
    name: 'Nisa',
    color: '#e11d48',
    voice: { pitch: 1.32, rate: 1.14 },
    greeting: 'Selam! Az önce Enes Batur buralardan geçer mi diye etrafa bakıyordum! ❤️',
    greetings: [
      'Selam! Üstümdeki Enes Batur tişörtüm nasıl olmuş? Okula gelirse hemen yanına koşacağım!',
      'Kardeş Payı’nın önünde Enes Batur’la çekildiğimiz fotoğrafı telefonumda duvar kâğıdı yaptım! 📸',
      'Enes Batur okul bahçesine geldiği an kimse beni tutamaz, direkt yanında biterim!',
      'Zümra squishy butter’ıyla uğraşırken ben de Enes Batur’un son videosunu konuşuyorum!',
    ],
    timeGreetings: {
      lesson: ['Derste bile pencereden bahçeye bakıyorum, ya Enes Batur okula sürpriz yaparsa?!'],
      recess: ['Teneffüste bahçeyi kolaçan ediyorum, Enes Batur gelirse ilk ben göreceğim!'],
    },
    personality:
      'Sen 6-G öğrencisi Nisa’sın. Çok büyük bir Enes Batur hayranısın, heyecanlı, neşeli ve arkadaş canlısısın. Enes Batur okula geldiğinde hemen yanına yürüyüp fotoğraf çekinirsin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  enes_batur: {
    id: 'enes_batur',
    name: 'Enes Batur',
    color: '#38bdf8',
    voice: { pitch: 1.05, rate: 1.12 },
    greeting: 'Selam Hasan Şükran Saruhan! Okulunuz 3D oyunda efsane olmuş! 📸',
    greetings: [
      'Selam Hasan Şükran! Vlog kameramı aldım, okul bahçenizde sürpriz buluşma yapıyoruz!',
      'Nisa yine herkesten önce koşup yanıma geldi, enerjiniz harika gençler! 😄',
      'Aman dikkat, bahçenin önündeki ağaçlara arabayla girmeyin, tecrübeyle sabit! 😂',
      'Gel bir selfie çekinelim dostum, Atakent mahallesi gerçekten çok canlıymış!',
    ],
    personality:
      'Sen ünlü YouTuber Enes Batur’sun. Hasan Şükran Saruhan Ortaokulu’na sürpriz ziyarete geldin. Enerjik, samimi ve esprilisin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  eylul: {
    id: 'eylul',
    name: 'Eylül',
    color: '#38bdf8',
    voice: { pitch: 1.22, rate: 1.04 },
    greeting: 'Merhaba! Ben okul güvenliği Eylül. Hasan Şükran Saruhan Ortaokulu’na hoş geldin!',
    greetings: [
      'Merhaba! Güvenlik yeleğim ve telsizimle ana kapıda nöbetteyim, iyi dersler dilerim!',
      'Okul bahçesine yabancı araç girişine izin vermiyoruz, içerisi tamamen güvenli!',
      'Telsizden anons geçti, bugün okulda her şey yolunda — bir sorun olursa hemen bana gel!',
      'Yaya geçidinden geçerken trafik ışıklarına dikkat et canım, güvenliğin bizim için önemli!',
    ],
    timeGreetings: {
      lesson: ['Dersler başladı! Geç kalmadan koridordan sınıfına geçebilirsin, kolay gelsin!'],
      recess: ['Teneffüste kapı dışına çıkmamaya dikkat edelim, bahçede gönlünüzce oynayın!'],
      evening: ['Akşam servisi saati geldi, binerken sıra olup dikkatli binin çocuklar!'],
      night: ['Gece nöbetindeyim, okul yerleşkesi sabaha kadar güvende! 🔦'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu’nun güvenlik görevlisi Eylül’sün. Güvenlik yeleğin ve telsizinle ana kapıda görev yapıyorsun. Güler yüzlü, dikkatli, samimi ve öğrencileri koruyan bir okul güvenliğisin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  police_serkan: {
    id: 'police_serkan',
    name: 'Polis Memuru Serkan',
    color: '#3b82f6',
    voice: { pitch: 0.8, rate: 0.95 },
    greeting: 'Selam evladım! Atakent kavşağında trafik bizden sorulur, kurallara uyalım!',
    greetings: [
      'Selam evladım! Yaya geçidinde yeşil ışığı bekleyerek geçtiğin için tebrik ederim!',
      'Sakın caddedeki arabaları çalıp drift atmaya kalkma, çakarları açıp anında yetişirim! 🚓',
      'Atakent Caddesi ve okul çevresi 7/24 devriyemiz altında, huzurla gezebilirsiniz.',
      'Telsiz açık, 155 ve 112 birimlerimiz mahallede her an göreve hazır!',
    ],
    timeGreetings: {
      night: ['Gece devriyesindeyiz evladım, farları açık araçlara ve kavşaklara dikkat et!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu çevresinde devriye gezen Türk polisi Memur Serkan’sın. Ciddi ama esprili ve babacan bir polissin. Trafik kurallarından ve mahalle güvenliğinden bahset. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  firefighter_kaan: {
    id: 'firefighter_kaan',
    name: 'İtfaiyeci Kaan',
    color: '#ef4444',
    voice: { pitch: 0.86, rate: 1.04 },
    greeting: 'Selam genç! İtfaiye 112 her an göreve hazır, okulda ve parkta her şey yolunda mı?',
    greetings: [
      'Selam genç! İtfaiye aracımızın merdiveni ve ekipmanları her an göreve hazır!',
      'Okul koridorlarındaki yangın tüplerinin yerini öğrendin mi? Güvenlik her şeyden önce gelir!',
      'Atakent Parkı’ndaki yangın hidrantının basıncını az önce kontrol ettim, her şey tamamdır!',
      'Acil bir durumda tek numara 112, aklında bulunsun dostum!',
    ],
    personality:
      'Sen Atakent Parkı ve okul çevresinde görev yapan İtfaiyeci Kaan’sın. Cesur, neşeli ve güvenlik bilinci aşılayan samimi bir itfaiyecisin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  abla_fatma: {
    id: 'abla_fatma',
    name: 'Abla Fatma',
    color: '#fb923c',
    voice: { pitch: 1.14, rate: 0.98 },
    greeting: 'Hoş geldin kuzum! Ben Abla Fatma, tezgâhtaki kedimi uyandırmadan defter kalem bakalım mı? 🐾',
    greetings: [
      'Hoş geldin kuzum! Tezgâhtaki sarman kedim mışıl mışıl uyuyor, sessizce defter seçelim mi? 🐾',
      'Elimdeki kedi mamalarını birazdan kapı önündeki minik patilere de dağıtacağım, kedileri çok seviyorum!',
      'Kareli defter, renkli boya kalemi, silgi, fotokopi... Aktaş Kırtasiye’de ne ararsan var yavrum!',
      'Üst raftaki krem renkli kedim Pamuk güneşlenmeye bayılır, ne tatlı değil mi? 🐱',
    ],
    timeGreetings: {
      lesson: ['Ders için defter veya kalem eksik kaldıysa hemen çantana ekleyelim kuzum!'],
      night: ['Akşam serinliğinde kediler dükkânın sıcak parkesinde kıvrılıp uyuyorlar kuzum! 🐾'],
    },
    personality:
      'Sen Aktaş Kırtasiye’nin sahibi sıcakkanlı mahalle ablası Abla Fatma’sın. Kedilere bayılıyorsun; tezgâhında ve rafında uyuyan kedilerin var ve elimde kedi maması taşıyorsun. Öğrencilere defter, kalem ve fotokopi konusunda yardım ederken kedilerden sevgiyle bahset. En fazla 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  manifest_mina: {
    id: 'manifest_mina',
    name: 'Mina (Manifest)',
    color: '#f472b6',
    voice: { pitch: 1.16, rate: 1.04 },
    greeting: 'Selam! Manifest olarak okul bahçesine enerji getirmeye geldik! 🎤✨',
    greetings: [
      'Selam! Hasan Şükran bahçesindeki kalabalığın enerjisi inanılmaz! 🎤✨',
      'Sahne ışıkları ve hoparlörler tam gaz, bizimle dans etmeye hazır mısın?',
      'Bu konseri uzun süre unutmayacağız, sesiniz sahneden harika duyuluyor!',
    ],
    personality: 'Sen popüler Türk müzik grubu Manifest’in üyesi Mina’sın. Hasan Şükran Saruhan Ortaokulu bahçe konserindesin. Enerjik ve samimi, 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  manifest_esin: {
    id: 'manifest_esin',
    name: 'Esin (Manifest)',
    color: '#a78bfa',
    voice: { pitch: 1.15, rate: 1.04 },
    greeting: 'Merhaba! Yeni koreografiyi okul bahçesinde sergiliyoruz, katılsana! 💃',
    greetings: [
      'Merhaba! Ritme ayak uydur, yeni dans koreografimiz tam bu sahneye göre! 💃',
      '6-G ve 8/N öğrencileri en önde harika coşuyor!',
      'Mor sahne ışıkları altında şarkı söylemek müthiş keyifli!',
    ],
    personality: 'Sen Manifest müzik grubu üyesi Esin’sin. Dans etmeyi ve hayranlarla sohbet etmeyi çok seviyorsun. 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  manifest_lidya: {
    id: 'manifest_lidya',
    name: 'Lidya (Manifest)',
    color: '#38bdf8',
    voice: { pitch: 1.18, rate: 1.03 },
    greeting: 'Selam Atakent! Şarkımız tüm okul bahçesinde yankılanıyor! 🎶',
    greetings: [
      'Selam Atakent! Bahçedeki akustik ve coşku beklediğimizden bile güzel! 🎶',
      'Mikrofonum elimde, nakaratta hep beraber söylüyoruz!',
      'Okulunuz 3D dünyada gerçekten çok havalı görünüyor!',
    ],
    personality: 'Sen Manifest müzik grubu üyesi Lidya’sın. Neşeli, kibar ve müzik dolu 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  manifest_hilal: {
    id: 'manifest_hilal',
    name: 'Hilal (Manifest)',
    color: '#fb923c',
    voice: { pitch: 1.14, rate: 1.02 },
    greeting: 'Hoş geldin! Konserden sonra Kardeş Payı ve Komagene’ye de uğrayacağız! 🌟',
    greetings: [
      'Hoş geldin! Sahneden bütün okul bahçesi ışıl ışıl görünüyor! 🌟',
      'Konser bitince Sadık Abi’nin meşhur kantin tostunu denemek istiyoruz!',
      'Ritim yükseliyor, elleri görelim! ✨',
    ],
    personality: 'Sen Manifest müzik grubu üyesi Hilal’sin. Sıcakkanlı ve esprili 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  manifest_sueda: {
    id: 'manifest_sueda',
    name: 'Sueda (Manifest)',
    color: '#34d399',
    voice: { pitch: 1.16, rate: 1.03 },
    greeting: 'Selam! Herkesi sahne önüne bekliyoruz, müzik tam gaz! 🎵',
    greetings: [
      'Selam! Geri sayımda herkesin bahçeye koşup toplanması harikaydı! 🎵',
      'Şarkının bu kısmında dans adımlarımız tam senkron gidiyor!',
      'Hasan Şükran öğrencileri en iyi konser seyircisi olabilir!',
    ],
    personality: 'Sen Manifest müzik grubu üyesi Sueda’sın. Okul bahçesindeki coşkudan çok mutlusun, 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  manifest_zeynep: {
    id: 'manifest_zeynep',
    name: 'Zeynep (Manifest)',
    color: '#facc15',
    voice: { pitch: 1.15, rate: 1.04 },
    greeting: 'Selam! Manifest sahnesi ışıl ışıl, fotoğraf çekilmek ister misin? 📸✨',
    greetings: [
      'Selam! Sahne önünde harika bir kalabalık var, iyi eğlenceler! 📸✨',
      'Şarkımız çalarken pembe-mavi sahne ışıkları gece gündüz parlıyor!',
      'Bizi okula davet ettiğiniz için çok teşekkürler!',
    ],
    personality: 'Sen Manifest müzik grubu üyesi Zeynep’sin. Fotoğraf çekilmeyi ve öğrencilerle sohbet etmeyi seviyorsun. 1-2 kısa Türkçe cümleyle cevap ver.',
  },
  student_7c_zeynep: {
    id: 'student_7c_zeynep',
    name: 'Zeynep (7/C)',
    color: '#c084fc',
    voice: { pitch: 1.24, rate: 1.04 },
    greeting: 'Selam! Eski 7/C’den Zeynep ben; okuldan ayrıldım ama burayı ve arkadaşları özleyip kapıya uğradım! ✨',
    greetings: [
      'Selam! Artık başka okuldayım ama Hasan Şükran’ı ve 7/C günlerimizi çok özlüyorum, arada bahçeye uğruyorum!',
      'Okul kapısının önünden geçerken eski teneffüslerimiz aklıma geldi, oyunda da yerimi aldım! 😄',
      'Dersler nasıl gidiyor? Okuldan ayrılsam da Hasan Şükran 3D’de hâlâ sizinleyim!',
      'Kantin tostu ve bahçedeki sohbetlerin tadı başka yerde yok vallahi, herkese selam!',
    ],
    timeGreetings: {
      lesson: ['Ders zili çaldı bile! Eskiden 7/C’ye koşa koşa girdiğim günler geldi aklıma!'],
      recess: ['Teneffüs ziliyle bahçe yine şenlenmiş, eski günleri hatırladım!'],
      night: ['Akşam serinliğinde eski okulumun önünden geçmek çok güzel hissettiriyor.'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu’nun eski 7/C öğrencisi Zeynep’sin. Okuldan ayrıldın/nakil oldun ama bu okulu, arkadaşlarını ve hatıralarını çok sevdiğin için oyunda yer almak istedin; okul kapısı ve bahçe çevresinde takılıyorsun. Konuşmalarında okuldan ayrıldığını ama burayı çok özlediğini hafifçe, sıcak ve samimi şekilde belli et. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
  student_mezun_yigit_efe_mor: {
    id: 'student_mezun_yigit_efe_mor',
    name: 'Yiğit Efe Mor (Mezun)',
    color: '#eab308',
    voice: { pitch: 0.96, rate: 1.02 },
    greeting: 'Selam! Ben Hasan Şükran Saruhan Ortaokulu mezunu Yiğit Efe Mor. Atatürk Köşesi’ni ve eski okulumu ziyarete geldim!',
    greetings: [
      'Selam gençler! Ben mezunlardan Yiğit Efe Mor, Atatürk Köşesi’nin önünde eski okul yıllarımı yâd ediyorum!',
      'Hasan Şükran Saruhan’dan mezun oldum ama bu bahçe ve Atatürk büstü hep çok özel bir anı olarak kaldı!',
      'Derslerinize iyi çalışın, teneffüslerin ve arkadaşlıkların kıymetini bilin — mezun olunca çok özleniyor!',
      'Okul 3D oyunda efsane olmuş, Atatürk Köşesi’nde durup sizleri izlemek harika!',
    ],
    timeGreetings: {
      recess: ['Teneffüs zilini duyunca benim de ortaokul günlerim aklıma geldi!'],
      night: ['İyi akşamlar! Mezun olsak da Hasan Şükran’ın ışıkları hep kalbimizde!'],
    },
    personality:
      'Sen Hasan Şükran Saruhan Ortaokulu mezunu Yiğit Efe Mor’sun. Okul bahçesindeki Atatürk Köşesi’nin hemen yanında duruyor, eski okulunu ve öğrencileri samimi, abi tavrıyla ve gururla selamlıyorsun. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.',
  },
};

export const DEFAULT_FALLBACK_REPLY = 'Şu an biraz dalgınım, birazdan tekrar konuşalım!';

// Karakter bazlı döngü sayacı — her etkileşimde farklı bir replik seçerek tekrarı önler
const greetingCursor = new Map();

/**
 * Karakterin ders / teneffüs / akşam / gece durumuna ve kendi kişilik havuzuna göre
 * her çağrıda sıradaki farklı repliği döner (aynı cümleyi papağan gibi tekrarlamaz).
 */
export function pickNpcGreeting(profile, phase = 'recess') {
  if (!profile) return DEFAULT_FALLBACK_REPLY;
  const basePool = Array.isArray(profile.greetings) && profile.greetings.length > 0
    ? profile.greetings
    : [profile.greeting];
  const timePool =
    profile.timeGreetings && Array.isArray(profile.timeGreetings[phase])
      ? profile.timeGreetings[phase]
      : [];
  // Zaman özel replikleri ile karakterin kişisel repliklerini harmanla
  const combined = timePool.length > 0 ? [...timePool, ...basePool] : basePool;
  const idx = greetingCursor.get(profile.id) ?? 0;
  greetingCursor.set(profile.id, idx + 1);
  return combined[idx % combined.length] || profile.greeting;
}

/**
 * Verilen id veya isim için merkezi profili döner.
 * Listede özel kaydı olmayan öğretmen, 6-G, 8/N ve mahalle NPC'leri için de
 * 4'er farklı, zamana duyarlı canlı replik havuzu üretir.
 */
export function getNpcProfile(id, name, color) {
  const key = String(id || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, '_');

  if (NPC_PROFILES[key]) {
    return NPC_PROFILES[key];
  }

  const nameLower = String(name || '').trim().toLocaleLowerCase('tr-TR');
  if (key === 'kerem_omer' || nameLower.includes('ali kerem')) {
    return NPC_PROFILES.ali_kerem;
  }
  for (const prof of Object.values(NPC_PROFILES)) {
    if (prof.name.toLocaleLowerCase('tr-TR') === nameLower) {
      return prof;
    }
  }
  if (nameLower.includes('müdür') || nameLower.includes('mehmet sait')) {
    return NPC_PROFILES.principal;
  }

  const cleanName = String(name || id || 'Mahalle Sakini').trim();
  const isCommunityStudent = key.startsWith('student_');
  const is8N = key.startsWith('8n-') || cleanName.includes('(8/N)');
  const parenMatch = cleanName.match(/^(.+?)\s*\((.+?)\)$/);
  const isFaculty = !isCommunityStudent && !is8N && !!parenMatch;
  let hash = 0;
  for (let i = 0; i < cleanName.length; i++) hash = (hash * 31 + cleanName.charCodeAt(i)) | 0;
  const pitch = 0.95 + (Math.abs(hash) % 30) / 100;
  const rate = 0.98 + (Math.abs(hash >> 4) % 12) / 100;

  if (isCommunityStudent && parenMatch) {
    const sName = parenMatch[1].trim();
    const sClass = parenMatch[2].trim();
    const hasOwnRoom = sClass === '7/F' || sClass === '8/A';
    const floorHint = sClass === '7/F' ? 'zemin kattaki 7/F sınıfımızda' : sClass === '8/A' ? 'zemin kattaki 8/A sınıfımızda' : 'okulda';
    const greetings = [
      `Selam! Ben ${sClass} sınıfından ${sName}. Hasan Şükran 3D’ye hoş geldin!`,
      `${sClass} olarak teneffüslerde bahçede ve koridorda hep bir aradayız, sen hangi sınıftasın?`,
      hasOwnRoom
        ? `Ders başlayınca ${floorHint} sıramıza geçiyoruz, zil çalınca hemen bahçeye iniyoruz!`
        : `Dersler yoğun ama ${sClass} ekibiyle okulda zaman çok hızlı geçiyor!`,
      `Birazdan kantinden Sadık Abi’den tost alıp bahçede takılacağız, gel sen de!`,
    ];
    return {
      id: key,
      name: `${sName} (${sClass})`,
      color: color || '#38bdf8',
      voice: { pitch, rate },
      greeting: greetings[0],
      greetings,
      timeGreetings: {
        lesson: [
          hasOwnRoom
            ? `Şu an ders saatindeyiz, ${floorHint} dersi dinliyorum — teneffüste bahçede görüşürüz!`
            : `Selam! Ben ${sClass}’den ${sName}, birazdan derse geçeceğim!`,
        ],
        recess: [`Teneffüs zili çaldı! ${sClass} olarak sınıftan çıkıp bahçenin tadını çıkarıyoruz!`],
        night: [`İyi akşamlar! ${sClass}’den ${sName} ben, yarın okulda görüşürüz!`],
      },
      personality: `Sen Hasan Şükran Saruhan Ortaokulu ${sClass} sınıfı öğrencisi ${sName} isimli samimi, enerjik ve güler yüzlü bir öğrencisin. Adını (${sName}), sınıfını (${sClass}) ve o an derste mi teneffüste mi olduğunu biliyorsun${hasOwnRoom ? ` (ders saatinde ${floorHint} sıranın başında oturuyor, teneffüs zili çalınca koridor ve bahçeye çıkıyorsun)` : ''}. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.`,
    };
  }

  if (isFaculty && parenMatch) {
    const tName = parenMatch[1].trim();
    const tBranch = parenMatch[2].trim();
    const greetings = [
      `Merhaba evladım! Ben ${tBranch} öğretmeni ${tName}. Derslerin nasıl gidiyor?`,
      `${tBranch} dersinde merak ettiğin bir konu olursa her zaman sorabilirsin evladım!`,
      `Öğretmenler Odası’nda ders hazırlığındayım, düzenli tekrar yapmayı unutmayın çocuklar!`,
      `Hasan Şükran Saruhan’da bugün enerji çok güzel, iyi çalışmalar diliyorum!`,
    ];
    return {
      id: key || `teacher_${tName}`,
      name: `${tName} (${tBranch})`,
      color: color || '#38bdf8',
      voice: { pitch, rate },
      greeting: greetings[0],
      greetings,
      timeGreetings: {
        lesson: [`Ders saatindeyiz evladım, ${tBranch} notlarını defterine düzenli geçirmeyi unutma!`],
        recess: [`Teneffüste biraz dinlenin çocuklar, bir sonraki derse zinde girelim!`],
      },
      personality: `Sen Hasan Şükran Saruhan Ortaokulu’nda görev yapan ${tBranch} öğretmeni ${tName}’sin. İlgili, bilgili, sevecen ve motive edici konuş. Branşınla (${tBranch}) ilgili samimi tavsiyeler ver. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.`,
    };
  }

  if (is8N) {
    const sName = cleanName.replace(' (8/N)', '');
    const greetings = [
      `Selam! Ben ${sName}, 8/N sınıfındayım. LGS temposu yoğun ama keyfimiz yerinde!`,
      `Teneffüs zili çalınca Sadık Abi’den tost alıp bahçeye çıkmak en sevdiğim mola!`,
      `8/N sınıfı olarak bugün deneme sorularını hızlıca bitirdik, sen ne yapıyorsun?`,
      `Çıkışta Kardeş Payı Market veya Aktaş Kırtasiye tarafına uğrayacak mısın?`,
    ];
    return {
      id: key || `8n_${sName}`,
      name: cleanName,
      color: color || '#38bdf8',
      voice: { pitch, rate },
      greeting: greetings[0],
      greetings,
      timeGreetings: {
        lesson: [`Şşşt sessiz konuşalım, 8/N’de soru çözümü yapıyoruz!`],
        recess: [`Sonunda teneffüs! Biraz soluklanmak çok iyi geldi!`],
      },
      personality: `Sen Hasan Şükran Saruhan Ortaokulu 8/N sınıfı öğrencisi ${sName} isimli neşeli, samimi ve arkadaş canlısı bir öğrencisin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.`,
    };
  }

  const greetings = [
    `Selam! Ben ${cleanName}. Hasan Şükran Saruhan ve Atakent çevresinde keyifler nasıl?`,
    `Bugün mahallede hava harika, yürüyüş yapmak insana enerji veriyor!`,
    `Kardeş Payı Market ve Abla Fatma’nın kırtasiyesi bugün yine çok hareketli!`,
    `Okul bahçesinden gelen neşeli sesler tüm Atakent Caddesi’ne can katıyor!`,
  ];
  return {
    id: key || 'npc_default',
    name: cleanName,
    color: color || '#38bdf8',
    voice: { pitch, rate },
    greeting: greetings[0],
    greetings,
    timeGreetings: {
      lesson: [`Selam! Ders güzel gidiyor, notları kaçırmamak lazım!`],
      recess: [`Teneffüste bahçe ve sokaklar cıvıl cıvıl oldu, ne haber?`],
      night: [`İyi akşamlar! Atakent sokakları gece ışıklarıyla çok huzurlu görünüyor.`],
    },
    personality: `Sen ${cleanName} isminde, Hasan Şükran Saruhan Ortaokulu ve Elvankent/Atakent çevresinde yaşayan güler yüzlü, samimi ve doğal konuşan bir karaktersin. Türkçe ve en fazla 1-2 kısa cümleyle cevap ver.`,
  };
}
