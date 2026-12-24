/* ══════════════════════════════════════════════════════════
   PURULIA — promises.html: who promised what, what was delivered
   Reads kasa_promises (published promises + daily news links);
   suggestions go to kasa_promise_suggest and wait for a moderator.
   ══════════════════════════════════════════════════════════ */
(() => {
  const CFG = window.KASA_CONFIG || {};
  const URL_ = CFG.SUPABASE_URL, KEY = CFG.SUPABASE_ANON_KEY;

  const T = {
    en: {
      sub_d: 'Promises made to {d} by its MPs, MLAs, municipalities and the state government, and promises made to all of West Bengal. Every promise links to where and when it was said. A promise is only marked in progress, delivered or broken with a link that shows it.',
      reps_h_d: "{d}'s MPs and MLAs", reps_sub_d: 'Everyone elected from {d}, from the 2026 Assembly and 2024 Lok Sabha results on Wikipedia, with the promises on record for each. "No promise on record" means we found none with a source; send one below if you know of one.',
      news_sub_d: 'Headlines about the people above, collected automatically every morning from Google News. They link to the original reports. They are not checked by us and never change a promise\'s status on their own.',
      empty_d: 'No promise made to {d} is on record yet. If you have a news link or video of one, add it below.', f_role_ph_d: 'e.g. MLA, {d}',
      pick_label: 'District', reps_h: "Purulia's MPs and MLAs",
      reps_sub: 'Promises on record for each of Purulia\'s elected representatives. "No promise on record" means we found no promise with a source; send one below if you know of one.',
      reps_none: 'No promise on record', reps_n: '{n} on record', rep_mp: 'MP, {s}', rep_mla: 'MLA, {s}',
      rec_mplads: 'MP fund (MPLADS): named among Bengal MPs with "either zero completions or absolutely no spending" as on 6 Jan 2026.',
      nav_home: 'Home', nav_money: 'Who runs the municipality',
      title: 'Who promised <em>what</em>, and what was delivered',
      sub: 'Promises made to Purulia by its MP, MLAs, the municipality and the state government. Every promise links to where and when it was said. A promise is only marked in progress, delivered or broken with a link that shows it. News links are added automatically every morning.',
      tile_all: 'Promises', st_promised: 'Nothing shown yet', st_in_progress: 'In progress', st_delivered: 'Delivered', st_broken: 'Broken', st_stalled: 'Stalled (180d+)', ev_rti: 'RTI reply', ev_official: 'Official order / tender', ev_photo: 'On-site photo', ev_news: 'News / statement', ev_none: 'No proof linked', days_since: '{n}d elapsed', chain_h: 'Accountability chain', chain_min: 'Minister', chain_state: 'State', chain_dist: 'District', budget_h: 'Budget', ba_no_line_found: 'No dedicated line found', ba_announced: 'Announced only', ba_budgeted_be: 'Budgeted (BE)', ba_revised_re: 'Revised (RE)', ba_spent_verified: 'Spent (verified)', ba_cag_audited: 'CAG audited', ba_be: 'BE', ba_re: 'RE', ba_spent: 'Spent', ba_src: 'Official PDF', ba_reply: 'Office reply', bf_all: 'All budgets', bf_linked: 'Budget linked', bf_unlinked: 'No budget line yet', b_linked: 'Budget linked', b_none: 'No budget line yet', bf_asof: 'Budget links registry updated {d} · {l} linked, {u} awaiting official budget line', draft_rti: 'Draft RTI', rti_copied: 'RTI draft copied', rti_fail: 'Could not copy RTI draft', ev_unverified: 'Unverified delivery claim', fresh_ok: 'Verified {d}', fresh_stale: 'Check transfer ({d})', fresh_unknown: 'Check transfer (undated)', rti_manual: 'Copy this RTI draft:', e_future_made: 'The date it was said cannot be in the future.', e_due_order: 'The promised-by date cannot be earlier than the date it was said.', e_status_order: 'The update date cannot be earlier than the date it was said.',
      list_h: 'Promises', all_people: 'Everyone', search_ph: 'Search promises', all_status: 'All', loading: 'Loading…',
      news_h: 'Latest news',
      news_sub: "Headlines about Purulia and the people above, collected automatically every morning from Google News. They link to the original reports. They are not checked by us and never change a promise's status on their own.",
      news_checked: 'Last checked {d}.', news_none: 'No headlines yet. The first daily check will add them.',
      none: 'No promises match.', none_yet: 'No promises published yet. Add one below.', load_err: 'Could not load the promises. Check your connection and reload.',
      strip_h: 'Over the years', strip_sub: 'Oldest first. Each frame is one promise; tap it to read the record.', said_on: 'Said on {d}', source: 'source', due: 'promised by {d}', overdue: 'past its date', status_on: '{s} on {d}', evidence: 'evidence', earlier: 'Earlier verdicts ({n})',
      in_news: 'In the news', suggest_update: 'Suggest an update',
      form_h: 'Add a promise, or an update',
      form_sub: 'Heard a promise in a speech, a newspaper or an official post? Add it with a link to where it was said. Seen a promise delivered, started or dropped? Use "Suggest an update" on that promise and add a link that shows it. A moderator checks every link before anything appears here.',
      upd_for: 'Update for: {p}', upd_cancel: 'Add a new promise instead',
      f_who: 'Who made the promise', f_who_ph: 'Name', f_role: 'Their position', f_role_ph: 'e.g. MLA, Purulia', f_promise: 'What was promised',
      f_made_on: 'Date it was said', f_due_by: 'Promised by (if a date was given)', f_source: 'Link to where it was said', f_source_name: 'Newspaper or channel (optional)',
      f_status: 'What has happened since', f_status_date: 'Date of that news', f_status_url: 'Link that shows it (needed unless "Nothing shown yet")',
      f_status_note: 'What the link shows (optional)', f_note: 'Note for the moderator (optional)', f_submit: 'Send for checking', f_sending: 'Sending…',
      f_thanks: 'Thank you. A moderator will check the link before it appears here.',
      e_who: 'Add who made the promise.', e_promise: 'Describe the promise (at least 10 letters).', e_date: 'Add the date it was said.',
      e_url: 'Add a link starting with http:// or https://.', e_evidence: 'Add a link and a date that show the progress, delivery or failure.', e_update: 'Pick what has happened, and add a link and a date that show it.',
      rules_h: 'How this page stays fair',
      rule_1: 'Every promise links to where it was said, with the date. No link, no entry.',
      rule_2: '"In progress", "delivered" and "broken" each need their own link and date. Without one, a promise stays at "nothing shown yet".',
      rule_3: 'A volunteer moderator checks each link before it is published. News headlines are collected by a free daily job and are only links, never a verdict.',
      rule_4: 'Anyone named here can reply or correct an entry through the <a href="grievance.html">Grievance Officer</a>. For who controls the municipality and its money, see <a href="municipality.html">Who runs the municipality</a>.'
    },
    bn: {
      sub_d: '{d}-এর সাংসদ, বিধায়ক, পুরসভা ও রাজ্য সরকারের দেওয়া প্রতিশ্রুতি, আর গোটা পশ্চিমবঙ্গকে দেওয়া প্রতিশ্রুতি। প্রতিটির সঙ্গে কোথায় ও কবে বলা হয়েছিল তার লিঙ্ক আছে। প্রমাণের লিঙ্ক ছাড়া কোনও প্রতিশ্রুতিকে "কাজ চলছে", "পূরণ হয়েছে" বা "ভাঙা" বলা হয় না।',
      reps_h_d: '{d}-এর সাংসদ ও বিধায়ক', reps_sub_d: '{d} থেকে নির্বাচিত সবাই (উইকিপিডিয়ায় ২০২৬ বিধানসভা ও ২০২৪ লোকসভার ফল), প্রত্যেকের নথিভুক্ত প্রতিশ্রুতি সহ। "কোনও প্রতিশ্রুতি নথিভুক্ত নেই" মানে সূত্রসহ কিছু পাইনি; জানা থাকলে নিচে পাঠান।',
      news_sub_d: 'ওপরের মানুষদের নিয়ে খবরের শিরোনাম, প্রতিদিন সকালে Google News থেকে নিজে থেকে সংগ্রহ করা। আমরা এগুলি যাচাই করি না, আর এগুলি নিজে থেকে কোনও প্রতিশ্রুতির অবস্থা বদলায় না।',
      empty_d: '{d}-কে দেওয়া কোনও প্রতিশ্রুতি এখনও নথিভুক্ত নেই। খবরের লিঙ্ক বা ভিডিও থাকলে নিচে যোগ করুন।', f_role_ph_d: 'যেমন বিধায়ক, {d}',
      pick_label: 'জেলা', reps_h: 'পুরুলিয়ার সাংসদ ও বিধায়ক',
      reps_sub: 'পুরুলিয়ার প্রত্যেক নির্বাচিত প্রতিনিধির নথিভুক্ত প্রতিশ্রুতি। "কোনও প্রতিশ্রুতি নথিভুক্ত নেই" মানে সূত্রসহ কোনও প্রতিশ্রুতি আমরা পাইনি; জানা থাকলে নিচে পাঠান।',
      reps_none: 'কোনও প্রতিশ্রুতি নথিভুক্ত নেই', reps_n: '{n}টি নথিভুক্ত', rep_mp: 'সাংসদ, {s}', rep_mla: 'বিধায়ক, {s}',
      rec_mplads: 'সাংসদ তহবিল (MPLADS): ৬ জানুয়ারি ২০২৬ পর্যন্ত "একটিও কাজ শেষ হয়নি বা একেবারেই খরচ হয়নি" এমন বাংলার সাংসদদের মধ্যে নাম আছে।',
      nav_home: 'হোম', nav_money: 'পুরসভা কে চালায়',
      title: 'কে <em>কী</em> প্রতিশ্রুতি দিয়েছিলেন, কী হয়েছে',
      sub: 'পুরুলিয়ার সাংসদ, বিধায়ক, পুরসভা ও রাজ্য সরকারের দেওয়া প্রতিশ্রুতি। প্রতিটি প্রতিশ্রুতির সঙ্গে কোথায় ও কবে বলা হয়েছিল তার লিঙ্ক আছে। প্রমাণের লিঙ্ক ছাড়া কোনও প্রতিশ্রুতিকে "কাজ চলছে", "পূরণ হয়েছে" বা "ভাঙা" বলা হয় না। খবরের লিঙ্ক প্রতিদিন সকালে নিজে থেকেই যোগ হয়।',
      tile_all: 'প্রতিশ্রুতি', st_promised: 'এখনও কিছু দেখা যায়নি', st_in_progress: 'কাজ চলছে', st_delivered: 'পূরণ হয়েছে', st_broken: 'ভাঙা', st_stalled: 'থমকে আছে (১৮০+ দিন)', ev_rti: 'RTI উত্তর', ev_official: 'সরকারি নির্দেশ / টেন্ডার', ev_photo: 'ঘটনাস্থলের ছবি', ev_news: 'খবর / বক্তব্য', ev_none: 'প্রমাণ যুক্ত নেই', days_since: '{n} দিন পার', chain_h: 'দায়বদ্ধতার শৃঙ্খল', chain_min: 'মন্ত্রী', chain_state: 'রাজ্য', chain_dist: 'জেলা', budget_h: 'বাজেট', ba_no_line_found: 'আলাদা খাত পাওয়া যায়নি', ba_announced: 'শুধু ঘোষণা', ba_budgeted_be: 'বাজেট বরাদ্দ (BE)', ba_revised_re: 'সংশোধিত (RE)', ba_spent_verified: 'খরচ যাচাইকৃত', ba_cag_audited: 'CAG অডিটকৃত', ba_be: 'BE', ba_re: 'RE', ba_spent: 'খরচ', ba_src: 'সরকারি PDF', ba_reply: 'দপ্তরের উত্তর', bf_all: 'সব বাজেট', bf_linked: 'বাজেট যুক্ত', bf_unlinked: 'বাজেট খাত এখনও নেই', b_linked: 'বাজেট যুক্ত', b_none: 'বাজেট খাত এখনও নেই', bf_asof: 'বাজেট লিঙ্ক তালিকা হালনাগাদ {d} · {l}টি যুক্ত, {u}টি সরকারি বাজেট খাতের অপেক্ষায়', draft_rti: 'RTI খসড়া', rti_copied: 'RTI খসড়া কপি হয়েছে', rti_fail: 'RTI খসড়া কপি করা যায়নি', ev_unverified: 'যাচাইবিহীন দাবি', fresh_ok: 'যাচাই {d}', fresh_stale: 'বদলি যাচাই করুন ({d})', fresh_unknown: 'বদলি যাচাই করুন (তারিখহীন)', rti_manual: 'এই RTI খসড়াটি কপি করুন:', e_future_made: 'বলার তারিখ ভবিষ্যতের হতে পারে না।', e_due_order: 'শেষ তারিখ বলার তারিখের আগে হতে পারে না।', e_status_order: 'আপডেটের তারিখ বলার তারিখের আগে হতে পারে না।',
      list_h: 'প্রতিশ্রুতি', all_people: 'সবাই', search_ph: 'প্রতিশ্রুতি খুঁজুন', all_status: 'সব', loading: 'লোড হচ্ছে…',
      news_h: 'সাম্প্রতিক খবর',
      news_sub: 'পুরুলিয়া ও ওপরের মানুষদের নিয়ে খবরের শিরোনাম, প্রতিদিন সকালে Google News থেকে নিজে থেকে সংগ্রহ করা। লিঙ্কগুলি মূল খবরে নিয়ে যায়। আমরা এগুলি যাচাই করি না, আর এগুলি নিজে থেকে কোনও প্রতিশ্রুতির অবস্থা বদলায় না।',
      news_checked: 'শেষ দেখা হয়েছে {d}।', news_none: 'এখনও কোনও শিরোনাম নেই। প্রথম দৈনিক খোঁজে যোগ হবে।',
      none: 'কোনও প্রতিশ্রুতি মেলেনি।', none_yet: 'এখনও কোনও প্রতিশ্রুতি প্রকাশ হয়নি। নিচে যোগ করুন।', load_err: 'প্রতিশ্রুতি লোড করা গেল না। সংযোগ দেখে আবার লোড করুন।',
      strip_h: 'বছরের পর বছর', strip_sub: 'পুরনো থেকে নতুন। প্রতিটি ফ্রেম একটি প্রতিশ্রুতি; রেকর্ড পড়তে ট্যাপ করুন।', said_on: 'বলা হয়েছিল {d}', source: 'সূত্র', due: '{d}-এর মধ্যে', overdue: 'সময় পেরিয়ে গেছে', status_on: '{s}, {d}', evidence: 'প্রমাণ', earlier: 'আগের রায় ({n})',
      in_news: 'খবরে', suggest_update: 'আপডেট জানান',
      form_h: 'প্রতিশ্রুতি বা আপডেট যোগ করুন',
      form_sub: 'ভাষণে, খবরের কাগজে বা সরকারি পোস্টে কোনও প্রতিশ্রুতি শুনেছেন? যেখানে বলা হয়েছিল তার লিঙ্ক দিয়ে যোগ করুন। কোনও প্রতিশ্রুতি পূরণ হতে, শুরু হতে বা বাদ পড়তে দেখেছেন? সেই প্রতিশ্রুতিতে "আপডেট জানান" চাপুন আর প্রমাণের লিঙ্ক দিন। কিছু প্রকাশের আগে একজন মডারেটর প্রতিটি লিঙ্ক দেখে নেন।',
      upd_for: 'আপডেট: {p}', upd_cancel: 'বদলে নতুন প্রতিশ্রুতি যোগ করুন',
      f_who: 'কে প্রতিশ্রুতি দিয়েছিলেন', f_who_ph: 'নাম', f_role: 'তাঁর পদ', f_role_ph: 'যেমন বিধায়ক, পুরুলিয়া', f_promise: 'কী প্রতিশ্রুতি দেওয়া হয়েছিল',
      f_made_on: 'কবে বলা হয়েছিল', f_due_by: 'কবের মধ্যে (তারিখ বলা থাকলে)', f_source: 'যেখানে বলা হয়েছিল তার লিঙ্ক', f_source_name: 'খবরের কাগজ বা চ্যানেল (ঐচ্ছিক)',
      f_status: 'তারপর কী হয়েছে', f_status_date: 'সেই খবরের তারিখ', f_status_url: 'প্রমাণের লিঙ্ক ("এখনও কিছু দেখা যায়নি" ছাড়া দরকার)',
      f_status_note: 'লিঙ্কে কী দেখা যাচ্ছে (ঐচ্ছিক)', f_note: 'মডারেটরের জন্য নোট (ঐচ্ছিক)', f_submit: 'যাচাইয়ের জন্য পাঠান', f_sending: 'পাঠানো হচ্ছে…',
      f_thanks: 'ধন্যবাদ। এখানে দেখানোর আগে একজন মডারেটর লিঙ্কটি দেখে নেবেন।',
      e_who: 'কে প্রতিশ্রুতি দিয়েছিলেন লিখুন।', e_promise: 'প্রতিশ্রুতিটি লিখুন (অন্তত ১০ অক্ষর)।', e_date: 'কবে বলা হয়েছিল তারিখ দিন।',
      e_url: 'http:// বা https:// দিয়ে শুরু লিঙ্ক দিন।', e_evidence: 'অগ্রগতি, পূরণ বা ব্যর্থতার প্রমাণের লিঙ্ক ও তারিখ দিন।', e_update: 'কী হয়েছে বেছে নিন, আর প্রমাণের লিঙ্ক ও তারিখ দিন।',
      rules_h: 'এই পাতা কীভাবে নিরপেক্ষ থাকে',
      rule_1: 'প্রতিটি প্রতিশ্রুতির সঙ্গে কোথায় ও কবে বলা হয়েছিল তার লিঙ্ক থাকে। লিঙ্ক নেই, তো যোগ হবে না।',
      rule_2: '"কাজ চলছে", "পূরণ হয়েছে" আর "ভাঙা" — প্রতিটির জন্য আলাদা লিঙ্ক ও তারিখ লাগে। না থাকলে প্রতিশ্রুতি "এখনও কিছু দেখা যায়নি" থাকে।',
      rule_3: 'প্রকাশের আগে একজন স্বেচ্ছাসেবী মডারেটর প্রতিটি লিঙ্ক দেখেন। খবরের শিরোনাম একটি বিনামূল্যের দৈনিক কাজে সংগ্রহ হয়; সেগুলি শুধু লিঙ্ক, রায় নয়।',
      rule_4: 'এখানে যাঁর নাম আছে তিনি <a href="grievance.html">অভিযোগ আধিকারিক</a>-এর মাধ্যমে উত্তর বা সংশোধন দিতে পারেন। পুরসভা কে চালায় ও টাকা কোথায় যায় জানতে দেখুন <a href="municipality.html">পুরসভা কে চালায়</a>।'
    },
    hi: {
      sub_d: '{d} के सांसदों, विधायकों, नगरपालिकाओं और राज्य सरकार के वादे, और पूरे पश्चिम बंगाल से किए गए वादे। हर वादे के साथ लिंक है कि वह कहाँ और कब कहा गया। सबूत के लिंक के बिना किसी वादे को "काम जारी", "पूरा" या "टूटा" नहीं कहा जाता।',
      reps_h_d: '{d} के सांसद और विधायक', reps_sub_d: '{d} से चुने गए सभी (विकिपीडिया पर 2026 विधानसभा और 2024 लोकसभा नतीजे), हर एक के दर्ज वादों के साथ। "कोई वादा दर्ज नहीं" का मतलब है कि स्रोत के साथ कुछ नहीं मिला; पता हो तो नीचे भेजें।',
      news_sub_d: 'ऊपर के लोगों से जुड़ी सुर्ख़ियाँ, हर सुबह Google News से अपने-आप जुटाई गईं। हम इन्हें नहीं जाँचते, और ये अपने-आप किसी वादे की स्थिति नहीं बदलतीं।',
      empty_d: '{d} से किया गया कोई वादा अभी दर्ज नहीं है। ख़बर का लिंक या वीडियो हो तो नीचे जोड़ें।', f_role_ph_d: 'जैसे विधायक, {d}',
      pick_label: 'ज़िला', reps_h: 'पुरुलिया के सांसद और विधायक',
      reps_sub: 'पुरुलिया के हर चुने हुए प्रतिनिधि के दर्ज वादे। "कोई वादा दर्ज नहीं" का मतलब है कि हमें स्रोत के साथ कोई वादा नहीं मिला; आपको पता हो तो नीचे भेजें।',
      reps_none: 'कोई वादा दर्ज नहीं', reps_n: '{n} दर्ज', rep_mp: 'सांसद, {s}', rep_mla: 'विधायक, {s}',
      rec_mplads: 'सांसद निधि (MPLADS): 6 जनवरी 2026 तक "या तो एक भी काम पूरा नहीं या बिल्कुल ख़र्च नहीं" वाले बंगाल के सांसदों में नाम है।',
      nav_home: 'होम', nav_money: 'नगरपालिका कौन चलाता है',
      title: 'किसने <em>क्या</em> वादा किया, और क्या पूरा हुआ',
      sub: 'पुरुलिया के सांसद, विधायकों, नगरपालिका और राज्य सरकार के वादे। हर वादे के साथ लिंक है कि वह कहाँ और कब कहा गया। सबूत के लिंक के बिना किसी वादे को "काम जारी", "पूरा" या "टूटा" नहीं कहा जाता। ख़बरों के लिंक हर सुबह अपने-आप जुड़ते हैं।',
      tile_all: 'वादे', st_promised: 'अभी कुछ नहीं दिखा', st_in_progress: 'काम जारी', st_delivered: 'पूरा हुआ', st_broken: 'टूटा', st_stalled: 'अटका हुआ (180+ दिन)', ev_rti: 'RTI जवाब', ev_official: 'सरकारी आदेश / टेंडर', ev_photo: 'मौके की फोटो', ev_news: 'ख़बर / बयान', ev_none: 'सबूत लिंक नहीं', days_since: '{n} दिन बीते', chain_h: 'जवाबदेही श्रृंखला', chain_min: 'मंत्री', chain_state: 'राज्य', chain_dist: 'ज़िला', budget_h: 'बजट', ba_no_line_found: 'अलग मद नहीं मिली', ba_announced: 'केवल घोषणा', ba_budgeted_be: 'बजट आवंटन (BE)', ba_revised_re: 'संशोधित (RE)', ba_spent_verified: 'व्यय सत्यापित', ba_cag_audited: 'CAG ऑडिटेड', ba_be: 'BE', ba_re: 'RE', ba_spent: 'खर्च', ba_src: 'सरकारी PDF', ba_reply: 'कार्यालय उत्तर', bf_all: 'सभी बजट', bf_linked: 'बजट लिंक', bf_unlinked: 'बजट मद अभी नहीं', b_linked: 'बजट लिंक', b_none: 'बजट मद अभी नहीं', bf_asof: 'बजट लिंक रजिस्ट्री अपडेट {d} · {l} लिंक, {u} आधिकारिक बजट मद की प्रतीक्षा में', draft_rti: 'RTI ड्राफ्ट', rti_copied: 'RTI ड्राफ्ट कॉपी हुआ', rti_fail: 'RTI ड्राफ्ट कॉपी नहीं हुआ', ev_unverified: 'असत्यापित दावा', fresh_ok: 'सत्यापित {d}', fresh_stale: 'तबादला जांचें ({d})', fresh_unknown: 'तबादला जांचें (बिना तिथि)', rti_manual: 'यह RTI ड्राफ्ट कॉपी करें:', e_future_made: 'कहने की तिथि भविष्य की नहीं हो सकती।', e_due_order: 'लक्ष्य तिथि कहने की तिथि से पहले नहीं हो सकती।', e_status_order: 'अपडेट तिथि कहने की तिथि से पहले नहीं हो सकती।',
      list_h: 'वादे', all_people: 'सभी', search_ph: 'वादे खोजें', all_status: 'सभी', loading: 'लोड हो रहा है…',
      news_h: 'ताज़ा ख़बरें',
      news_sub: 'पुरुलिया और ऊपर के लोगों से जुड़ी सुर्ख़ियाँ, हर सुबह Google News से अपने-आप जुटाई गईं। लिंक मूल ख़बर पर ले जाते हैं। हम इन्हें नहीं जाँचते, और ये अपने-आप किसी वादे की स्थिति नहीं बदलतीं।',
      news_checked: 'आख़िरी बार देखा गया {d}।', news_none: 'अभी कोई सुर्ख़ी नहीं। पहली रोज़ की जाँच में जुड़ेंगी।',
      none: 'कोई वादा नहीं मिला।', none_yet: 'अभी कोई वादा प्रकाशित नहीं हुआ। नीचे जोड़ें।', load_err: 'वादे लोड नहीं हो सके। कनेक्शन देखकर फिर लोड करें।',
      strip_h: 'साल दर साल', strip_sub: 'पुराने से नए। हर फ़्रेम एक वादा है; रिकॉर्ड पढ़ने के लिए टैप करें।', said_on: 'कहा गया {d}', source: 'स्रोत', due: '{d} तक', overdue: 'समय निकल गया', status_on: '{s}, {d}', evidence: 'सबूत', earlier: 'पहले के फ़ैसले ({n})',
      in_news: 'ख़बरों में', suggest_update: 'अपडेट बताएँ',
      form_h: 'वादा या अपडेट जोड़ें',
      form_sub: 'किसी भाषण, अख़बार या सरकारी पोस्ट में वादा सुना? जहाँ कहा गया उसका लिंक देकर जोड़ें। कोई वादा पूरा होते, शुरू होते या छूटते देखा? उस वादे पर "अपडेट बताएँ" दबाएँ और सबूत का लिंक दें। कुछ भी दिखने से पहले एक मॉडरेटर हर लिंक जाँचता है।',
      upd_for: 'अपडेट: {p}', upd_cancel: 'इसके बजाय नया वादा जोड़ें',
      f_who: 'वादा किसने किया', f_who_ph: 'नाम', f_role: 'उनका पद', f_role_ph: 'जैसे विधायक, पुरुलिया', f_promise: 'क्या वादा किया गया',
      f_made_on: 'कब कहा गया', f_due_by: 'कब तक (अगर तारीख़ बताई गई)', f_source: 'जहाँ कहा गया उसका लिंक', f_source_name: 'अख़बार या चैनल (वैकल्पिक)',
      f_status: 'उसके बाद क्या हुआ', f_status_date: 'उस ख़बर की तारीख़', f_status_url: 'सबूत का लिंक ("अभी कुछ नहीं दिखा" के सिवा ज़रूरी)',
      f_status_note: 'लिंक में क्या दिखता है (वैकल्पिक)', f_note: 'मॉडरेटर के लिए नोट (वैकल्पिक)', f_submit: 'जाँच के लिए भेजें', f_sending: 'भेजा जा रहा है…',
      f_thanks: 'धन्यवाद। यहाँ दिखने से पहले एक मॉडरेटर लिंक जाँचेगा।',
      e_who: 'वादा किसने किया, लिखें।', e_promise: 'वादा लिखें (कम से कम 10 अक्षर)।', e_date: 'कब कहा गया, तारीख़ दें।',
      e_url: 'http:// या https:// से शुरू होने वाला लिंक दें।', e_evidence: 'प्रगति, पूरा होने या नाकामी का लिंक और तारीख़ दें।', e_update: 'क्या हुआ चुनें, और सबूत का लिंक और तारीख़ दें।',
      rules_h: 'यह पेज निष्पक्ष कैसे रहता है',
      rule_1: 'हर वादे के साथ लिंक और तारीख़ है कि वह कहाँ कहा गया। लिंक नहीं, तो एंट्री नहीं।',
      rule_2: '"काम जारी", "पूरा हुआ" और "टूटा" — हर एक के लिए अलग लिंक और तारीख़ चाहिए। वरना वादा "अभी कुछ नहीं दिखा" पर रहता है।',
      rule_3: 'प्रकाशित होने से पहले एक स्वयंसेवी मॉडरेटर हर लिंक जाँचता है। ख़बरों की सुर्ख़ियाँ एक मुफ़्त रोज़ाना काम से जुटती हैं; वे सिर्फ़ लिंक हैं, फ़ैसला नहीं।',
      rule_4: 'जिनका नाम यहाँ है वे <a href="grievance.html">शिकायत अधिकारी</a> के ज़रिए जवाब या सुधार भेज सकते हैं। नगरपालिका कौन चलाता है और पैसा कहाँ जाता है, देखें <a href="municipality.html">नगरपालिका कौन चलाता है</a>।'
    }
  };

  let lang = 'en';
  try { lang = localStorage.getItem('kasa_lang') || 'en'; } catch (e) {}
  if (!T[lang]) lang = 'en';
  // Outside Purulia, keys with a '_d' twin use it, with {d} = the district's name.
  const place = { slug: 'purulia', name: '', name_bn: '' };
  const t = (k, vars) => {
    if (place.slug !== 'purulia' && T.en[k + '_d']) k += '_d';
    vars = { d: lang === 'bn' && place.name_bn ? place.name_bn : place.name, ...vars };
    let s = (T[lang] && T[lang][k]) || T.en[k] || k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.split('{' + a + '}').join(b);
    return s;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? u : '#';
  const locale = () => ({ bn: 'bn-IN', hi: 'hi-IN' }[lang] || 'en-IN');
  const fmtDate = (d) => {
    if (!d) return '';
    const x = new Date(d.length === 10 ? d + 'T00:00:00' : d);
    return isNaN(+x) ? '' : x.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const state = { promises: [], news: [], reps: [], checked: null, who: '', status: '', budget: '', q: '', updateOf: null, loaded: false, failed: false, sectors: null, ministers: null, budgetLinks: null };

  function applyStatic(){
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-t-html]').forEach(el => { el.innerHTML = t(el.dataset.tHtml); });
    document.querySelectorAll('[data-t-ph]').forEach(el => { el.placeholder = t(el.dataset.tPh); });
    document.querySelectorAll('.pr-lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    setPlaceMeta();
  }

  // Tab title and share tags follow the place, like the brand line ("— Parishkar <District>").
  function setPlaceMeta(){
    if (!place.name) return;
    const title = `Promises: who promised what, and what was delivered — Parishkar ${place.name}`, desc = t('sub');
    document.title = title;
    [['meta[name="description"]', desc], ['meta[property="og:title"]', title], ['meta[property="og:description"]', desc]]
      .forEach(([sel, v]) => { const el = document.querySelector(sel); if (el) el.setAttribute('content', v); });
  }

  async function rpc(name, body){
    const res = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && (data.details || data.message)) || `HTTP ${res.status}`);
    return data;
  }

  // English view leaves out headlines in Bengali script; বাংলা view keeps them.
  function isBengali(s){ return /\p{Script=Bengali}/u.test(s || ''); }
  function shownNews(){ return state.news; }
  function newsFor(who){
    const w = who.toLowerCase();
    return shownNews().filter(n => (n.who && n.who === who) || (n.title || '').toLowerCase().includes(w)).slice(0, 3);
  }

  const SECTOR_KEYWORDS = {
    roads_pwd: ['road', 'bridge', 'highway', 'culvert', 'flyover', 'pwd', 'pavement', 'street', 'bypass', 'drain', 'রাস্তা', 'সেতু', 'পুল', 'সড়ক'],
    water_phe: ['water', 'tap', 'drinking', 'phe', 'pipeline', 'irrigation', 'dam', 'pond', 'well', 'borewell', 'sanitation', 'toilet', 'জল', 'পানীয়', 'নল'],
    health: ['hospital', 'clinic', 'health', 'phc', 'medical', 'doctor', 'ambulance', 'medicine', 'blood', 'bed', 'হাসপাতাল', 'স্বাস্থ্য', 'ডাক্তার'],
    education: ['school', 'college', 'university', 'teacher', 'classroom', 'student', 'library', 'education', 'স্কুল', 'কলেজ', 'বিশ্ববিদ্যালয়', 'শিক্ষা'],
    power: ['electric', 'power', 'substation', 'transformer', 'light', 'solar', 'wbsedcl', 'বিদ্যুৎ', 'আলো'],
    police: ['police', 'crime', 'station', 'safety', 'law', 'cctv', 'security', 'traffic', 'পুলিশ', 'থানা'],
    forests: ['forest', 'tree', 'elephant', 'wildlife', 'environment', 'park', 'green', 'বন', 'হাতি', 'গাছ'],
    land_revenue: ['land', 'patta', 'deed', 'mutation', 'boundary', 'survey', 'revenue', 'জমি', 'পাট্টা'],
    welfare_food: ['ration', 'pension', 'welfare', 'tribal', 'icds', 'anganwadi', 'housing', 'awas', 'scholarship', 'food', 'রেশন', 'আবাস', 'ভাতা'],
    agriculture_econ: ['farmer', 'crop', 'seed', 'fertilizer', 'market', 'mandi', 'industry', 'factory', 'job', 'employment', 'fish', 'tourism', 'train', 'rail', 'airport', 'কৃষি', 'চাকরি', 'শিল্প', 'রেল'],
    panchayat_rd: ['panchayat', 'gram', 'village', 'block', 'bdo', 'rural', 'mgnrega', '100 day', 'পঞ্চায়েত', 'গ্রাম'],
    general_admin: ['district', 'office', 'municipal', 'municipality', 'ward', 'town', 'city', 'civic']
  };

  function todayIso(){ return new Date().toISOString().slice(0, 10); }

  function daysSince(d){
    if (!d) return null;
    const ds = String(d).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) return null;
    const t0 = Date.parse(ds);
    if (Number.isNaN(t0)) return null;
    return Math.max(0, Math.floor((Date.now() - t0) / 86400000));
  }

  function hasValidUrl(u){ return /^https?:\/\/\S+$/i.test(String(u || '').trim()); }

  // Only let a status_date reset the 180-day stall clock if it has a valid proof link and is not in the future.
  function lastActivityDate(p){
    const today = todayIso();
    if (p.status !== 'promised' && p.status_date && hasValidUrl(p.status_source_url)){
      const sd = String(p.status_date).slice(0, 10);
      if (sd <= today) return sd;
    }
    return p.made_on;
  }

  function isStalled(p){
    if (p.status === 'delivered' || p.status === 'broken') return false;
    const today = todayIso();
    if (p.due_by && String(p.due_by).slice(0, 10) < today) return true;
    const age = daysSince(lastActivityDate(p));
    return age !== null && age > 180;
  }

  function isGovHost(host){
    const h = String(host || '').toLowerCase().replace(/\.$/, '');
    return h === 'gov.in' || h.endsWith('.gov.in') || h === 'nic.in' || h.endsWith('.nic.in');
  }

  // Hardened evidence classifier: parses hostname instead of substring-matching 'rti' (which matched 'article'/'party').
  function evidenceTier(p){
    const raw = String(p.evidence_type || p.verification_tier || '').toLowerCase();
    if (raw === 'rti' || raw.includes('rti_reply') || raw.includes('rti reply')) return 'rti';
    if (raw === 'official' || raw.includes('tender') || raw.includes('sanction') || raw.includes('work_order')) return 'official';
    if (raw === 'photo' || raw.includes('on_site')) return 'photo';
    const rawUrl = String(p.status_source_url || '').trim();
    const note = String(p.status_note || '').toLowerCase();
    if (!hasValidUrl(rawUrl)){
      return p.status === 'delivered' ? 'unverified' : 'none';
    }
    let parsed = null;
    try { parsed = new URL(rawUrl); } catch (e) { parsed = null; }
    const host = parsed ? parsed.hostname.toLowerCase() : '';
    const pathQ = parsed ? (parsed.pathname + ' ' + parsed.search).toLowerCase() : '';
    if (host.includes('rtionline') || host === 'rti.gov.in' || /rti[-_]vault\.html/.test(pathQ) || /\brti\s*(reply|response|order|appeal|act)\b/.test(note) || /\bunder\s+rti\b/.test(note)) return 'rti';
    if (isGovHost(host) || (/\btender\b|\bsanction\b|\bwork order\b|\bgazette\b|\bmemo no\b/.test(note) && isGovHost(host))) return 'official';
    if (/\.(pdf)$/i.test(parsed ? parsed.pathname : '') && isGovHost(host)) return 'official';
    if (/\b(on-site|field photo|geotagged|site photo|timestamped photo)\b/.test(note)) return 'photo';
    return 'news';
  }

  function matchWord(hay, word){
    if (/^[a-z0-9 ]+$/i.test(word)){
      const escW = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp('\\b' + escW + '\\b', 'i').test(hay);
    }
    return hay.includes(word);
  }

  function detectSector(p){
    if (p.sector && state.sectors && state.sectors.sectors && state.sectors.sectors[p.sector]) return p.sector;
    const hay = [p.promise, p.role, p.area, p.status_note].filter(Boolean).join(' ').toLowerCase();
    let best = 'general_admin', bestScore = 0;
    for (const [k, words] of Object.entries(SECTOR_KEYWORDS)){
      if (k === 'general_admin') continue;
      let score = 0;
      for (const w of words){ if (matchWord(hay, w)) score++; }
      if (score > bestScore){ bestScore = score; best = k; }
    }
    if (bestScore > 0) return best;
    return 'general_admin';
  }

  function matchMinisters(sectorKey){
    const meta = state.sectors && state.sectors.sectors && state.sectors.sectors[sectorKey];
    const mins = state.ministers && state.ministers.ministers;
    if (!meta || !meta.portfolioHints || !Array.isArray(mins)) return [];
    const hints = meta.portfolioHints.map(h => String(h).trim()).filter(Boolean);
    return mins.filter(m => Array.isArray(m.portfolios) && m.portfolios.some(pf => {
      const lp = String(pf).toLowerCase();
      return hints.some(h => matchWord(lp, h.toLowerCase()));
    }));
  }

  function officerFreshness(dStr){
    if (!dStr) return { cls: 'is-warn', stale: true, text: t('fresh_unknown') };
    const age = daysSince(dStr);
    const fmt = String(dStr).slice(0, 10);
    if (age === null) return { cls: 'is-warn', stale: true, text: t('fresh_unknown') };
    if (age <= 90) return { cls: 'is-ok', stale: false, text: t('fresh_ok', { d: fmt }) };
    if (age <= 180) return { cls: '', stale: false, text: fmt };
    return { cls: 'is-warn', stale: true, text: t('fresh_stale', { d: fmt }) };
  }

  function chainFor(p){
    if (!state.sectors) return null;
    const sectorKey = detectSector(p);
    const meta = (state.sectors.sectors && state.sectors.sectors[sectorKey]) || { label: sectorKey };
    const dist = (state.sectors.districts && state.sectors.districts[place.slug]) || {};
    const distList = Array.isArray(dist[sectorKey]) ? dist[sectorKey] : [];
    const distOfficer = distList.find(o => !o.officeOnly && o.name) || distList[0] || null;
    const stateList = (state.sectors.stateHeads && Array.isArray(state.sectors.stateHeads[sectorKey])) ? state.sectors.stateHeads[sectorKey] : [];
    const stateHead = stateList[0] || null;
    const minister = matchMinisters(sectorKey)[0] || null;
    if (!minister && !stateHead && !distOfficer) return null;
    return { sectorKey, sectorLabel: meta.label, minister, stateHead, districtOfficer: distOfficer };
  }

  // Always address the statutory designation/office first so an RTI remains valid after an officer transfer.
  function buildRtiDraft(p, chain){
    const target = chain && chain.districtOfficer ? chain.districtOfficer : null;
    const fresh = target ? officerFreshness(target.verifiedDate) : null;
    const inc = (target && target.name)
      ? (fresh && fresh.stale ? ` [verify incumbent; last listed: ${target.name}]` : ` (${target.name})`)
      : '';
    const addTo = target
      ? `${target.designation}${inc}${target.office ? ', ' + target.office : ''}`
      : `District Magistrate / Public Information Officer, ${place.name || 'District'}`;
    const today = new Date();
    const replyBy = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);
    const made = p.made_on ? String(p.made_on).slice(0, 10) : 'date on record';
    return [
      'Application under Section 6(1) of the Right to Information Act, 2005',
      '',
      'To: State Public Information Officer (SPIO)',
      `Office: ${addTo}`,
      `District: ${place.name || 'West Bengal'}`,
      `Date: ${today.toISOString().slice(0, 10)} (Statutory 30-day reply deadline: ${replyBy})`,
      '',
      `Subject: Status and expenditure details regarding public commitment by ${p.who}${p.role ? ' (' + p.role + ')' : ''}`,
      '',
      `Commitment on record (${made}): "${p.promise}"`,
      p.source_url ? `Public source: ${p.source_url}` : '',
      '',
      'Please provide the following information:',
      '1. Current status of this project/commitment (not started / DPR stage / sanctioned / in progress / completed).',
      '2. Administrative approval / DPR / sanction order number and date.',
      '3. Total funds sanctioned, released, and actually utilised to date (with scheme head: MPLAD/MLALAD/State/Central).',
      '4. Name of the executing agency/contractor, work order date, and stipulated completion deadline.',
      '5. If delayed or not started, file notings/reasons recorded for the delay.',
      '',
      'Statutory fee of Rs. 10 attached as per WB RTI Rules. If any part pertains to another public authority, please transfer under Section 6(3) within 5 days.'
    ].filter((l, i, arr) => l !== '' || arr[i - 1] !== '').join('\n');
  }

    function renderTiles(){
    const c = { promised: 0, in_progress: 0, delivered: 0, broken: 0 };
    state.promises.forEach(p => { c[p.status] = (c[p.status] || 0) + 1; });
    document.getElementById('pr-n-all').textContent = state.promises.length;
    for (const k of Object.keys(c)) document.getElementById('pr-n-' + k).textContent = c[k];
  }

  function renderWho(){
    const sel = document.getElementById('pr-who');
    const people = [...new Set(state.promises.map(p => p.who))].sort((a, b) => a.localeCompare(b));
    sel.innerHTML = `<option value="">${esc(t('all_people'))}</option>` +
      people.map(p => `<option value="${esc(p)}"${p === state.who ? ' selected' : ''}>${esc(p)}</option>`).join('');
  }

  const FUNDED_STAGES = new Set(['budgeted_be', 'revised_re', 'spent_verified', 'cag_audited']);
  function budgetEntry(p){
    const map = (state.budgetLinks && state.budgetLinks.links) || null;
    return p.budget_audit || (map && map[String(p.id)]) || null;
  }
  function hasBudgetLine(p){
    const b = budgetEntry(p);
    if (!b || !FUNDED_STAGES.has(b.audit_stage)) return false;
    return hasValidUrl(b.source_pdf_url)
      || typeof b.allocation_be_cr === 'number'
      || typeof b.allocation_re_cr === 'number'
      || typeof b.actual_spent_cr === 'number';
  }

  function renderBudgetChips(){
    const box = document.getElementById('pr-budget-chips');
    const asof = document.getElementById('pr-budget-asof');
    if (!box) return;
    const total = state.promises.length;
    const linked = state.promises.filter(hasBudgetLine).length;
    const unlinked = total - linked;
    const counts = { '': total, linked, unlinked };
    const keys = { '': 'bf_all', linked: 'bf_linked', unlinked: 'bf_unlinked' };
    box.querySelectorAll('.pr-chip').forEach(btn => {
      const k = btn.dataset.budget || '';
      const label = t(keys[k]);
      btn.textContent = state.loaded ? `${label} (${counts[k]})` : label;
      btn.setAttribute('aria-pressed', String(state.budget === k));
    });
    if (asof){
      const updated = state.budgetLinks && state.budgetLinks.updated;
      if (state.loaded && updated){
        asof.hidden = false;
        asof.textContent = t('bf_asof', { d: fmtDate(updated) || updated, l: linked, u: unlinked });
      } else {
        asof.hidden = true;
      }
    }
  }

  function renderBudgetLine(p){
    const b = budgetEntry(p);
    if (!b || !b.audit_stage) return '';
    const stageKey = 'ba_' + b.audit_stage;
    const stageLabel = T.en[stageKey] ? t(stageKey) : String(b.audit_stage);
    const fy = b.fiscal_year ? ` (${esc(b.fiscal_year)})` : '';
    const nums = [];
    if (typeof b.allocation_be_cr === 'number') nums.push(`${esc(t('ba_be'))} ₹${esc(b.allocation_be_cr)} cr`);
    if (typeof b.allocation_re_cr === 'number') nums.push(`${esc(t('ba_re'))} ₹${esc(b.allocation_re_cr)} cr`);
    if (typeof b.actual_spent_cr === 'number') nums.push(`${esc(t('ba_spent'))} ₹${esc(b.actual_spent_cr)} cr`);
    const pdfOk = hasValidUrl(b.source_pdf_url);
    const srcHtml = pdfOk ? ` · <a href="${esc(safeUrl(b.source_pdf_url))}" target="_blank" rel="noopener nofollow">${esc(b.source_doc_title || t('ba_src'))} ↗</a>` : '';
    const replyHtml = (b.office_reply_note || hasValidUrl(b.office_reply_url))
      ? ` · ${hasValidUrl(b.office_reply_url) ? `<a href="${esc(safeUrl(b.office_reply_url))}" target="_blank" rel="noopener nofollow">${esc(t('ba_reply'))} ↗</a>` : esc(b.office_reply_note)}`
      : '';
    return `<div class="pr-meta pr-budget"><b>${esc(t('budget_h'))}${fy}:</b> ${esc(stageLabel)}${nums.length ? ' · ' + nums.join(' · ') : ''}${srcHtml}${replyHtml}</div>`;
  }

  function renderList(){
    const el = document.getElementById('pr-list');
    if (state.failed){ el.innerHTML = `<li class="an-empty">${esc(t('load_err'))}</li>`; return; }
    if (!state.loaded) return;
    if (!state.promises.length){ el.innerHTML = `<li class="an-empty">${esc(t(place.slug === 'purulia' ? 'none_yet' : 'empty_d'))}</li>`; return; }
    const q = state.q.toLowerCase();
    const rows = state.promises.filter(p => (!state.who || p.who === state.who) &&
      (!state.status || (state.status === 'stalled' ? isStalled(p) : p.status === state.status)) &&
      (!state.budget || (state.budget === 'linked' ? hasBudgetLine(p) : !hasBudgetLine(p))) &&
      (!q || [p.who, p.role, p.promise, p.area].join(' ').toLowerCase().includes(q)));
    renderStrip(rows);
    if (!rows.length){ el.innerHTML = `<li class="an-empty">${esc(t('none'))}</li>`; return; }
    const today = new Date().toISOString().slice(0, 10);
    el.innerHTML = rows.map(p => {
      const news = newsFor(p.who);
      const late = p.due_by && p.due_by < today && p.status !== 'delivered';
      const stalled = isStalled(p);
      const age = daysSince(lastActivityDate(p));
      const ev = evidenceTier(p);
      const chain = chainFor(p);
      const chainHtml = chain ? `<div class="pr-chain">
          <div class="pr-chain-h">${esc(t('chain_h'))} · ${esc(chain.sectorLabel)}</div>
          ${chain.minister ? `<div class="pr-chain-row">${esc(t('chain_min'))}: <b>${esc(chain.minister.name)}</b></div>` : ''}
          ${chain.stateHead ? `<div class="pr-chain-row">${esc(t('chain_state'))}: <b>${esc(chain.stateHead.name || chain.stateHead.designation)}</b>${chain.stateHead.name ? ` · ${esc(chain.stateHead.designation)}` : ''}</div>` : ''}
          ${chain.districtOfficer ? (() => { const f = officerFreshness(chain.districtOfficer.verifiedDate); return `<div class="pr-chain-row">${esc(t('chain_dist'))}: <b>${esc(chain.districtOfficer.name || chain.districtOfficer.designation)}</b>${chain.districtOfficer.name ? ` · ${esc(chain.districtOfficer.designation)}` : ''}${chain.districtOfficer.phone ? ` · ${esc(chain.districtOfficer.phone)}` : ''} <span class="pr-fresh ${esc(f.cls)}">${esc(f.text)}</span></div>`; })() : ''}
        </div>` : '';
      return `<li class="pr-item" id="p-${esc(p.id)}">
        <div class="pr-badges">
          <span class="pr-status pr-s-${esc(p.status)}">${esc(t('st_' + p.status))}</span>
          ${stalled ? `<span class="pr-status pr-s-stalled">${esc(t('st_stalled'))}</span>` : ''}
          <span class="pr-ev is-${esc(ev)}">${esc(t('ev_' + ev))}</span>
          <span class="pr-ev ${hasBudgetLine(p) ? 'is-budget-linked' : 'is-budget-none'}">${esc(t(hasBudgetLine(p) ? 'b_linked' : 'b_none'))}</span>
        </div>
        <div class="pr-who">${(() => {
          const hit = state.reps.find(r => (r.name || '').trim().toLowerCase() === String(p.who || '').trim().toLowerCase());
          if (!hit) return esc(p.who);
          const href = hit.kind === 'ac' && hit.key ? `mla.html?ac=${encodeURIComponent(String(hit.key).replace(/^ac:/, ''))}`
            : hit.kind === 'pc' && hit.slug ? `mp.html?mp=${encodeURIComponent(hit.slug)}` : '';
          return href ? `<a href="${esc(href)}" style="color:inherit;text-decoration:underline;text-underline-offset:3px;">${esc(p.who)} ↗</a>` : esc(p.who);
        })()}</div>
        ${p.role || p.area ? `<div class="pr-role">${esc([p.role, p.area].filter(Boolean).join(' · '))}</div>` : ''}
        <div class="pr-text">${esc(p.promise)}</div>
        <div class="pr-meta">
          ${esc(t('said_on', { d: fmtDate(p.made_on) }))}${age !== null && p.status !== 'delivered' ? ` · ${esc(t('days_since', { n: age }))}` : ''} · <a href="${esc(safeUrl(p.source_url))}" target="_blank" rel="noopener nofollow">${esc(p.source_name || t('source'))} ↗</a>
          ${p.due_by ? ` · ${esc(t('due', { d: fmtDate(p.due_by) }))}${late ? ` (${esc(t('overdue'))})` : ''}` : ''}
          ${p.status !== 'promised' && p.status_source_url ? `<br>${esc(t('status_on', { s: t('st_' + p.status), d: fmtDate(p.status_date) }))} · <a href="${esc(safeUrl(p.status_source_url))}" target="_blank" rel="noopener nofollow">${esc(t('evidence'))} ↗</a>${p.status_note ? ` · ${esc(p.status_note)}` : ''}` : ''}
        </div>
        ${renderBudgetLine(p)}
        ${chainHtml}
        ${p.history && p.history.length ? `<details class="pr-hist"><summary class="pr-meta">${esc(t('earlier', { n: p.history.length }))}</summary><ul>${p.history.map(h =>
          `<li class="pr-meta">${esc(t('status_on', { s: t('st_' + h.status), d: fmtDate(h.status_date) }))} · <a href="${esc(safeUrl(h.status_source_url))}" target="_blank" rel="noopener nofollow">${esc(t('evidence'))} ↗</a>${h.status_note ? ` · ${esc(h.status_note)}` : ''}</li>`).join('')}</ul></details>` : ''}
        ${news.length ? `<div class="pr-news"><span class="pr-meta">${esc(t('in_news'))}</span>${news.map(n =>
          `<a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener nofollow">${lang === 'en' && isBengali(n.title) ? '<span class="pr-lang-tag">BN</span>' : ''}${esc(n.title)}${n.source ? ` — ${esc(n.source)}` : ''}</a>`).join('')}</div>` : ''}
        <div class="pr-card-acts">
          <button type="button" class="pr-upd" data-upd="${esc(p.id)}">${esc(t('suggest_update'))}</button>
          <button type="button" class="pr-rti" data-rti="${esc(p.id)}">${esc(t('draft_rti'))}</button>
        </div>
      </li>`;
    }).join('');
  }

  // The same promises as a film strip, oldest first: one frame per promise, its verdict and date on the frame.
  function renderStrip(rows){
    const box = document.getElementById('pr-strip');
    if (!box) return;
    if (rows.length < 2){ box.hidden = true; return; }
    const frames = rows.slice().sort((a, b) => String(a.made_on).localeCompare(String(b.made_on)));
    box.hidden = false;
    box.innerHTML = `<div class="pr-strip-h"><b>${esc(t('strip_h'))}</b> <span class="pr-meta">${esc(t('strip_sub'))}</span></div>
      <ol class="pr-strip-film">${frames.map(p => `<li><a href="#p-${esc(p.id)}">
        <span class="pr-strip-y">${esc(String(p.made_on).slice(0, 4))}</span>
        <span class="pr-strip-who">${esc(p.who)}</span>
        <span class="pr-strip-txt">${esc(p.promise.length > 90 ? p.promise.slice(0, 88) + '…' : p.promise)}</span>
        <span class="pr-status pr-s-${esc(p.status)}">${esc(t('st_' + p.status))}${p.status !== 'promised' && p.status_date ? ' · ' + esc(String(p.status_date).slice(0, 4)) : ''}</span>
      </a></li>`).join('')}</ol>`;
  }

  function renderNews(){
    const el = document.getElementById('pr-feed');
    document.getElementById('pr-news-checked').textContent = state.checked ? t('news_checked', { d: fmtDate(state.checked) }) : '';
    if (state.failed){ el.innerHTML = `<li class="an-empty">${esc(t('load_err'))}</li>`; return; }
    if (!state.loaded) return;
    if (!shownNews().length){ el.innerHTML = `<li class="an-empty">${esc(t('news_none'))}</li>`; return; }
    el.innerHTML = shownNews().slice(0, 25).map(n => `<li><a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener nofollow">${lang === 'en' && isBengali(n.title) ? '<span class="pr-lang-tag">BN</span>' : ''}${esc(n.title)}</a>
      <small>${esc([n.source, fmtDate(n.published_at)].filter(Boolean).join(' · '))}</small></li>`).join('');
  }

  function renderForm(){
    const p = state.updateOf && state.promises.find(x => x.id === state.updateOf);
    const lab = document.getElementById('pr-upd-for');
    document.querySelectorAll('#pr-form [data-new]').forEach(el => { el.hidden = !!p; });
    if (p){
      lab.hidden = false;
      lab.innerHTML = `${esc(t('upd_for', { p: `${p.who}: ${p.promise.slice(0, 120)}${p.promise.length > 120 ? '…' : ''}` }))}
        <button type="button" class="pr-upd" id="pr-upd-cancel">${esc(t('upd_cancel'))}</button>`;
      document.getElementById('pr-upd-cancel').addEventListener('click', () => { state.updateOf = null; renderForm(); });
    } else lab.hidden = true;
  }

  // Sourced facts about a representative's work that are not promises.
  const RECORDS = {
    'jyotirmay singh mahato': [{ k: 'rec_mplads', url: 'https://sundayguardianlive.com/news/bengal-mps-show-uneven-mplads-delivery-164124/', src: 'The Sunday Guardian, 11 Jan 2026' }]
  };

  // Which promises are this district's: made to all of West Bengal, by one of its MPs/MLAs, or
  // naming the district or one of its towns in their area or role.
  async function promiseFilter(slug){
    const PF = window.PlaceFacts, about = await PF.textFilter(slug);
    const mine = new Set(state.reps.map(r => r.name.trim().toLowerCase()));
    return p => {
      const txt = [p.area, p.role].filter(Boolean).join(' ');
      return PF.statewide(txt) || mine.has((p.who || '').trim().toLowerCase()) || about(txt);
    };
  }

  function reps(){
    if (place.slug !== 'purulia') return state.reps.map(r => ({ name: r.name, role: t('rep_' + r.role, { s: r.seat }) }));
    const C = window.KASA_CITY || {};
    const out = [];
    Object.entries(C.lokSabha || {}).forEach(([seat, v]) => {
      const mp = typeof v.mp === 'string' ? (C.reps || {})[v.mp] : v.mp;
      if (mp && mp.name) out.push({ name: mp.name, role: t('rep_mp', { s: seat }) });
    });
    (C.constituencies || []).forEach(c => { if (c.mla) out.push({ name: c.mla.name, role: t('rep_mla', { s: c.name }) }); });
    return out;
  }

  function renderReps(){
    const el = document.getElementById('pr-reps');
    if (!el) return;
    const list = reps();
    el.closest('section').hidden = !list.length;
    const norm = (x) => (x || '').trim().toLowerCase();
    el.innerHTML = list.map(r => {
      const n = state.loaded ? state.promises.filter(p => norm(p.who) === norm(r.name)).length : null;
      const count = n === null ? '' : n ? `<button type="button" class="pr-upd" data-who="${esc(r.name)}">${esc(t('reps_n', { n }))}</button>`
        : `<span class="pr-none">${esc(t('reps_none'))}</span>`;
      const recs = (RECORDS[norm(r.name)] || []).map(x =>
        `<div class="pr-meta">${esc(t(x.k))} <a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener nofollow">${esc(x.src)} ↗</a></div>`).join('');
      return `<li><div class="pr-who">${esc(r.name)}</div><div class="pr-role">${esc(r.role)}</div>${count}${recs}</li>`;
    }).join('');
  }

  function renderAll(){ applyStatic(); renderTiles(); renderReps(); renderWho(); renderBudgetChips(); renderList(); renderNews(); renderForm(); }

  // Ray-cast: is [lng, lat] inside a Polygon or MultiPolygon (outer rings)?
  function inside([x, y], geom){
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    return polys.some(rings => {
      const r = rings[0]; let c = false;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++){
        const [xi, yi] = r[i], [xj, yj] = r[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    });
  }

  // A town chosen on the map: only the MLA and MP of the seats that cover it. A whole district keeps all its reps.
  async function localReps(slug, reps){
    let k = null; try { k = localStorage.getItem('parishkar_place'); } catch (e) {}
    const tw = k && (await window.PlaceFacts.towns()).find(p => p.slug === k && p.district === slug);
    if (!tw || !tw.at) return reps;
    const g = await fetch('places/wb_assembly.geojson').then(r => r.ok ? r.json() : null).catch(() => null);
    const seats = g ? g.features.filter(f => f.properties.d === slug && inside(tw.at, f.geometry)) : [];
    if (!seats.length) return reps;
    const keys = new Set(seats.flatMap(f => ['ac:' + f.properties.ac, 'pc:' + f.properties.pc]));
    return reps.filter(r => keys.has(r.key));
  }

  async function load(){
    const PF = window.PlaceFacts;
    if (PF){
      await PF.load().catch(() => null);
      if (PF.data){
        const D = PF.data.districts[PF.current()];
        Object.assign(place, { slug: PF.current(), name: D.name, name_bn: D.name_bn || '' });
        // Choosing a district reloads the page with ?d=<slug>, so every list and count is recalculated.
        const pick = document.getElementById('pr-pick');
        PF.picker(pick.querySelector('select'), place.slug, () => location.reload());
        pick.hidden = false;
      }
    }
    if (place.slug !== 'purulia' && PF) state.reps = await localReps(place.slug, await PF.reps(place.slug));
    applyStatic(); renderReps();
    try {
      const [d, secData, minData, blData] = await Promise.all([
        rpc('kasa_promises'),
        fetch('places/wb_sector_officials.json').then(r => r.ok ? r.json() : null).catch(() => null),
        fetch('places/wb_ministers.json').then(r => r.ok ? r.json() : null).catch(() => null),
        fetch('places/wb_budget_links.json').then(r => r.ok ? r.json() : null).catch(() => null)
      ]);
      state.sectors = secData;
      state.ministers = minData;
      state.budgetLinks = blData;
      const keep = PF && PF.data ? await promiseFilter(place.slug) : () => true;
      state.promises = ((d && d.promises) || []).filter(keep);
      // The daily news check searches Purulia; elsewhere keep only headlines about the people shown.
      const people = new Set(state.promises.map(p => p.who).concat(state.reps.map(r => r.name)));
      state.news = ((d && d.news) || []).filter(n => place.slug === 'purulia' || people.has(n.who));
      state.checked = d && d.news_checked_at;
      state.loaded = true;
      // promises.html?who=Name (from a representative's sheet on the report map) opens on that person.
      const who = (new URLSearchParams(location.search).get('who') || '').trim().toLowerCase();
      const hit = who && state.promises.find(p => (p.who || '').trim().toLowerCase() === who);
      if (hit) state.who = hit.who;
    } catch (e){
      const snap = await fetch('places/wb_promises_snapshot.json').then(r => r.ok ? r.json() : null).catch(() => null);
      if (snap && Array.isArray(snap.promises)){
        state.promises = snap.promises;
        state.news = Array.isArray(snap.news) ? snap.news : [];
        state.checked = snap.news_checked_at || snap.checked || null;
        state.loaded = true;
      } else {
        state.failed = true;
      }
    }
    renderAll();
    if (location.hash.startsWith('#p-')){ const el = document.querySelector(location.hash); if (el) el.scrollIntoView(); }
  }

  document.querySelectorAll('.pr-lang button').forEach(b => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('kasa_lang', lang); } catch (e) {}
    renderAll();
  }));
  document.getElementById('pr-reps').addEventListener('click', e => {
    const b = e.target.closest('[data-who]');
    if (!b) return;
    state.who = b.dataset.who; renderWho(); renderList();
    document.getElementById('pr-promises').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('pr-who').addEventListener('change', e => { state.who = e.target.value; renderList(); });
  document.getElementById('pr-q').addEventListener('input', e => { state.q = e.target.value; renderList(); });
  document.querySelectorAll('#pr-status-chips .pr-chip').forEach(b => b.addEventListener('click', () => {
    state.status = b.dataset.status;
    document.querySelectorAll('#pr-status-chips .pr-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderList();
  }));
  document.querySelectorAll('#pr-budget-chips .pr-chip').forEach(b => b.addEventListener('click', () => {
    state.budget = b.dataset.budget;
    document.querySelectorAll('#pr-budget-chips .pr-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderList();
  }));
  document.getElementById('pr-list').addEventListener('click', e => {
    const rb = e.target.closest('[data-rti]');
    if (rb){
      const p = state.promises.find(x => String(x.id) === String(rb.dataset.rti));
      if (!p) return;
      const text = buildRtiDraft(p, chainFor(p));
      const orig = rb.textContent;
      const showManual = () => {
        const card = rb.closest('.pr-item');
        if (!card) return;
        let box = card.querySelector('.pr-rti-box');
        if (!box){
          box = document.createElement('div');
          box.className = 'pr-rti-box';
          box.innerHTML = `<div class="pr-chain-h">${esc(t('rti_manual'))}</div><textarea readonly aria-label="RTI Draft"></textarea>`;
          card.appendChild(box);
        }
        const ta = box.querySelector('textarea');
        ta.value = text;
        ta.focus();
        ta.select();
      };
      const legacyCopy = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        document.body.removeChild(ta);
        return ok;
      };
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(() => {
          rb.textContent = t('rti_copied');
          setTimeout(() => { rb.textContent = orig; }, 2200);
        }).catch(() => {
          if (legacyCopy()){ rb.textContent = t('rti_copied'); setTimeout(() => { rb.textContent = orig; }, 2200); }
          else { rb.textContent = t('rti_fail'); showManual(); setTimeout(() => { rb.textContent = orig; }, 2200); }
        });
      } else if (legacyCopy()){
        rb.textContent = t('rti_copied');
        setTimeout(() => { rb.textContent = orig; }, 2200);
      } else {
        rb.textContent = t('rti_fail');
        showManual();
        setTimeout(() => { rb.textContent = orig; }, 2200);
      }
      return;
    }
    const b = e.target.closest('[data-upd]');
    if (!b) return;
    state.updateOf = b.dataset.upd;
    renderForm();
    const f = document.getElementById('pr-form');
    f.status.value = 'delivered';
    document.getElementById('pr-suggest').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('pr-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, msg = document.getElementById('pr-msg'), btn = document.getElementById('pr-submit');
    const v = (n) => (f[n].value || '').trim();
    const isUrl = (u) => /^https?:\/\/\S+$/i.test(u);
    const fail = (k) => { msg.className = 'pr-msg err'; msg.textContent = t(k); };
    const status = v('status');
    if (state.updateOf){
      if (status === 'promised' || !isUrl(v('status_source_url')) || !v('status_date')) return fail('e_update');
    } else {
      if (v('who').length < 2) return fail('e_who');
      if (v('promise').length < 10) return fail('e_promise');
      if (!v('made_on')) return fail('e_date');
      if (v('made_on') > todayIso()) return fail('e_future_made');
      if (v('due_by') && v('due_by') < v('made_on')) return fail('e_due_order');
      if (!isUrl(v('source_url'))) return fail('e_url');
      if (status !== 'promised' && (!isUrl(v('status_source_url')) || !v('status_date'))) return fail('e_evidence');
      if (status !== 'promised' && v('status_date') < v('made_on')) return fail('e_status_order');
    }
    btn.disabled = true; btn.textContent = t('f_sending'); msg.className = 'pr-msg'; msg.textContent = '';
    try {
      await rpc('kasa_promise_suggest', {
        p_who: v('who') || null, p_role: v('role') || null, p_promise: v('promise') || null, p_made_on: v('made_on') || null,
        p_source_url: v('source_url') || null, p_source_name: v('source_name') || null, p_status: status,
        p_status_source_url: v('status_source_url') || null, p_status_date: v('status_date') || null,
        p_status_note: v('status_note') || null, p_update_of: state.updateOf, p_note: v('note') || null,
        p_due_by: v('due_by') || null
      });
      f.reset(); state.updateOf = null; renderForm();
      msg.textContent = t('f_thanks');
    } catch (err){
      msg.className = 'pr-msg err'; msg.textContent = err.message;
    } finally {
      btn.disabled = false; btn.textContent = t('f_submit');
    }
  });

  applyStatic();
  if (!URL_ || !KEY){ state.failed = true; renderAll(); } else load();
})();
