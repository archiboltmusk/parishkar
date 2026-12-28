/* Unified Liquid Glass App Shell, Tabbed Hubs & Trilingual (EN/BN/HI) Chrome for Parishkar.
 * Keeps top nav, 7 segmented hub bars, mobile bottom tab bar, More drawer,
 * Light/Dark theme, and EN/বাংলা/हिन्दी language synced across all 39 subpages.
 */
(function () {
  if (window.__PARISHKAR_SHELL__) return;
  var path = (location.pathname || '').split('/').pop() || 'index.html';
  if (path === 'kasa.html' || path === 'og-card.html') return;
  window.__PARISHKAR_SHELL__ = true;

  var I18N = {
    en: {
      brand: 'Parishkar',
      skip_main: 'Skip to main content',
      nav_report: 'Report', nav_track: 'Track', nav_learn: 'Learn', nav_community: 'Community',
      nav_map: 'Map', nav_wards: 'Wards', nav_analytics: 'Analytics', nav_communities: 'Communities',
      cta_report: 'Report →', tab_report: 'Report', btn_more: 'More', drawer_title: 'Parishkar Hubs',
      offline: 'Offline — showing cached page',
      hub_accountability: 'Accountability', hub_stats: 'Data & Stats', hub_action: 'Track & Escalate',
      hub_community: 'Community', hub_layers: 'Civic Layers', hub_admin: 'Operations', hub_about: 'About',
      t_wards: 'Wards', t_ward_scorecard: 'Ward Scorecards', t_voice_rights: 'Voice & Rights', t_human_capital: 'Human Capital', t_court_delay: 'Court Delays', t_district_kit: 'District Kit', t_municipality: 'Municipality', t_mp: 'MP & MLA', t_offices: 'Offices',
      t_promises: 'Promises', t_sector_audit: 'Sector Radar', t_reforms: 'Reforms', t_courts: 'Judiciary', t_works: 'Public Works', t_money: 'Tax & Spending', t_mlalad: 'MLA / MP Funds', t_rtivault: 'RTI Vault', t_demands12: 'Demands & Queue', t_events: 'Events', t_jago: 'Jago', t_pdigest: 'Purulia Digest',
      t_overview: 'Overview', t_districts: 'Districts', t_cities: 'Cities', t_profile: 'District Profile', t_record: 'Public Record', t_opendata: 'Open Data',
      t_case: 'Track Case', t_escalate: 'Escalate', t_rtiletter: 'Draft RTI', t_rti: 'RTI Tracker', t_helplines: 'Helplines', t_scams: 'Scams in India', t_radar: 'Audit Radar', t_friction: 'Friction Map', t_healthcheck: 'Clinic Check', t_degreeguide: 'Degree Guide',
      t_groups: 'Groups', t_demands: 'Public Demands', t_adopt: 'Adopt a Spot', t_playbook: 'Ward Playbook', t_digest: 'Weekly Digest', t_calendar: 'Civic Calendar',
      t_allreports: 'All Reports', t_toilets: 'Public Toilets', t_waste: 'Waste', t_schools: 'Schools', t_addtown: 'Add Your Town',
      t_mod: 'Moderation', t_partner: 'Partner Queue',
      t_solve: 'Solve Anything', t_twin: 'Digital Twin', t_blueprint: 'Blueprint', t_how: 'Methodology', t_lifecycle: 'How It Works', t_faq: 'Help & FAQ', t_accessibility: 'Accessibility', t_rules: 'Rules', t_grievance: 'Grievance', t_privacy: 'Privacy', t_terms: 'Terms', t_changelog: 'Changelog',
      bc_home: 'Home',
      case_title: 'Still unresolved past the fix date?', case_sub: 'Take official next steps using this case record.',
      grp_tools: 'Directories & RTI', grp_layers: 'Civic Layers', grp_about: 'About & Governance', t_powertree: 'Who do I call?', t_cadre: 'IAS & IPS Directory', t_audit: 'Asset-Jump Audit', t_rtiledger: 'RTI Ledger', t_bribelog: 'Fee vs. Asked', t_anomalies: 'Record Flags', t_mlalad_short: 'MLALAD & MPLADS', t_rtivault_short: 'Public RTI Reply Vault', t_demands_charter: 'Demands Charter', t_events_pulse: 'Pulse Events', t_jago_short: 'Jago Purulia', t_whatsapp_card: 'Weekly WhatsApp Card', util_h: 'Share or verify this page', util_wa: 'WhatsApp', util_copy: 'Copy link', util_copied: 'Copied', util_print: 'Print', util_verify: 'Verify claims', util_fix: 'Report an error'
    },
    bn: {
      brand: 'পরিষ্কার',
      skip_main: 'মূল বিষয়বস্তুতে যান',
      nav_report: 'রিপোর্ট', nav_track: 'ট্র্যাক', nav_learn: 'জানুন', nav_community: 'সমাজ',
      nav_map: 'মানচিত্র', nav_wards: 'ওয়ার্ড', nav_analytics: 'পরিসংখ্যান', nav_communities: 'স্বেচ্ছাসেবক',
      cta_report: 'রিপোর্ট →', tab_report: 'রিপোর্ট', btn_more: 'আরও', drawer_title: 'পরিষ্কার মেনু',
      offline: 'অফলাইন — সংরক্ষিত পাতা দেখাচ্ছে',
      hub_accountability: 'জবাবদিহি', hub_stats: 'তথ্য ও পরিসংখ্যান', hub_action: 'ট্র্যাক ও পদক্ষেপ',
      hub_community: 'সমাজ ও দল', hub_layers: 'নাগরিক পরিষেবা', hub_admin: 'পরিচালনা', hub_about: 'পরিচিতি',
      t_wards: 'ওয়ার্ড', t_ward_scorecard: 'ওয়ার্ড স্কোরকার্ড', t_voice_rights: 'ভয়েস ও অধিকার', t_human_capital: 'স্কুল ও নিরাপত্তা', t_court_delay: 'মামলার বিলম্ব', t_district_kit: 'জেলা প্যাক কিট', t_municipality: 'পৌরসভা', t_mp: 'সাংসদ ও বিধায়ক', t_offices: 'দপ্তর',
      t_promises: 'প্রতিশ্রুতি', t_sector_audit: 'খাতভিত্তিক জবাবদিহি', t_reforms: 'সংস্কার', t_courts: 'বিচারব্যবস্থা', t_works: 'সরকারি কাজ', t_money: 'কর ও ব্যয়', t_mlalad: 'বিধায়ক/সাংসদ তহবিল', t_rtivault: 'RTI ভল্ট', t_demands12: 'দাবি ও তালিকা', t_events: 'অনুষ্ঠান', t_jago: 'জাগো', t_pdigest: 'পুরুলিয়া ডাইজেস্ট',
      t_overview: 'সারসংক্ষেপ', t_districts: 'জেলা তুলনা', t_cities: 'শহরসমূহ', t_profile: 'জেলা তথ্য', t_record: 'সরকারি নথি', t_opendata: 'ওপেন ডেটা',
      t_case: 'কেস ট্র্যাক', t_escalate: 'ঊর্ধ্বতন অভিযোগ', t_rtiletter: 'RTI চিঠি', t_rti: 'RTI ট্র্যাকার', t_helplines: 'হেল্পলাইন', t_scams: 'ভারতের প্রতারণা', t_radar: 'অডিট রাডার', t_friction: 'ঘর্ষণ মানচিত্র', t_healthcheck: 'ক্লিনিক যাচাই', t_degreeguide: 'ডিগ্রি নির্দেশিকা',
      t_groups: 'দলসমূহ', t_demands: 'নাগরিক দাবি', t_adopt: 'এলাকা দত্তক', t_playbook: 'ওয়ার্ড প্লেবুক', t_digest: 'সাপ্তাহিক সারাংশ', t_calendar: 'নাগরিক ক্যালেন্ডার',
      t_allreports: 'সব রিপোর্ট', t_toilets: 'পাবলিক টয়লেট', t_waste: 'বর্জ্য ব্যবস্থাপনা', t_schools: 'বিদ্যালয়', t_addtown: 'শহর যোগ করুন',
      t_mod: 'মডারেশন', t_partner: 'অফিসার কিউ',
      t_solve: 'সমাধান পদ্ধতি', t_twin: 'ডিজিটাল টুইন', t_blueprint: 'পরিকল্পনা', t_how: 'পদ্ধতি', t_lifecycle: 'কীভাবে কাজ করে', t_faq: 'সহায়তা ও FAQ', t_accessibility: 'অ্যাক্সেসিবিলিটি', t_rules: 'নিয়মাবলি', t_grievance: 'অভিযোগ আধিকারিক', t_privacy: 'গোপনীয়তা', t_terms: 'শর্তাবলি', t_changelog: 'পরিবর্তন তালিকা',
      bc_home: 'হোম',
      case_title: 'নির্ধারিত তারিখের পরেও সমাধান হয়নি?', case_sub: 'এই নথি ব্যবহার করে পরবর্তী সরকারি পদক্ষেপ নিন।',
      grp_layers: 'নাগরিক পরিষেবা', grp_about: 'পরিচিতি ও নিয়ম', util_h: 'এই পাতা শেয়ার বা যাচাই করুন', util_wa: 'WhatsApp', util_copy: 'লিঙ্ক কপি', util_copied: 'কপি হয়েছে', util_print: 'প্রিন্ট', util_verify: 'তথ্য যাচাই', util_fix: 'ভুল জানান'
    },
    hi: {
      brand: 'परिष्कार',
      skip_main: 'मुख्य सामग्री पर जाएं',
      nav_report: 'रिपोर्ट', nav_track: 'ट्रैक', nav_learn: 'जानें', nav_community: 'समुदाय',
      nav_map: 'नक्शा', nav_wards: 'वार्ड', nav_analytics: 'आंकड़े', nav_communities: 'समुदाय',
      cta_report: 'रिपोर्ट →', tab_report: 'रिपोर्ट', btn_more: 'और', drawer_title: 'परिष्कार मेन्यू',
      offline: 'ऑफ़लाइन — सहेजा गया पेज दिख रहा है',
      hub_accountability: 'जवाबदेही', hub_stats: 'डेटा और आंकड़े', hub_action: 'ट्रैक और कार्रवाई',
      hub_community: 'समुदाय', hub_layers: 'नागरिक सेवाएं', hub_admin: 'संचालन', hub_about: 'परिचय',
      t_wards: 'वार्ड', t_ward_scorecard: 'वार्ड स्कोरकार्ड', t_voice_rights: 'आवाज़ और अधिकार', t_human_capital: 'मानव पूंजी ऑडिट', t_court_delay: 'कोर्ट देरी ट्रैकर', t_district_kit: 'ज़िला पैक किट', t_municipality: 'नगरपालिका', t_mp: 'सांसद और विधायक', t_offices: 'कार्यालय',
      t_promises: 'वादे', t_sector_audit: 'सेक्टर जवाबदेही', t_reforms: 'सुधार', t_courts: 'न्यायपालिका', t_works: 'सरकारी काम', t_money: 'कर और खर्च', t_mlalad: 'विधायक/सांसद निधि', t_rtivault: 'RTI वॉल्ट', t_demands12: 'मांगें और कतार', t_events: 'कार्यक्रम', t_jago: 'जागो', t_pdigest: 'पुरुलिया डाइजेस्ट',
      t_overview: 'सारांश', t_districts: 'ज़िले', t_cities: 'शहर', t_profile: 'ज़िला प्रोफ़ाइल', t_record: 'सार्वजनिक रिकॉर्ड', t_opendata: 'ओपन डेटा',
      t_case: 'केस ट्रैक', t_escalate: 'उच्च शिकायत', t_rtiletter: 'RTI पत्र', t_rti: 'RTI ट्रैकर', t_helplines: 'हेल्पलाइन', t_scams: 'भारत के घोटाले', t_radar: 'ऑडिट राडार', t_friction: 'घर्षण मानचित्र', t_healthcheck: 'क्लिनिक जाँच', t_degreeguide: 'डिग्री गाइड',
      t_groups: 'समूह', t_demands: 'जन मांगें', t_adopt: 'स्थान गोद लें', t_playbook: 'वार्ड प्लेबुक', t_digest: 'साप्ताहिक सार', t_calendar: 'नागरिक कैलेंडर',
      t_allreports: 'सभी रिपोर्ट', t_toilets: 'सार्वजनिक शौचालय', t_waste: 'कचरा प्रबंधन', t_schools: 'स्कूल', t_addtown: 'शहर जोड़ें',
      t_mod: 'मॉडरेशन', t_partner: 'अधिकारी कतार',
      t_solve: 'समाधान गाइड', t_twin: 'डिजिटल ट्विन', t_blueprint: 'ब्लूप्रिंट', t_how: 'पद्धति', t_lifecycle: 'कैसे काम करता है', t_faq: 'सहायता और FAQ', t_accessibility: 'अभिगम्यता', t_rules: 'नियम', t_grievance: 'शिकायत अधिकारी', t_privacy: 'गोपनीयता', t_terms: 'शर्तें', t_changelog: 'बदलाव लॉग',
      bc_home: 'होम',
      case_title: 'तय तारीख के बाद भी समाधान नहीं हुआ?', case_sub: 'इस रिकॉर्ड के साथ अगला आधिकारिक कदम उठाएं।',
      grp_tools: 'निर्देशिका और RTI', grp_layers: 'नागरिक सेवाएं', grp_about: 'परिचय और नियम', util_h: 'इस पेज को शेयर या जांचें', util_wa: 'WhatsApp', util_copy: 'लिंक कॉपी', util_copied: 'कॉपी हुआ', util_print: 'प्रिंट', util_verify: 'दावे जांचें', util_fix: 'गलती बताएं'
    },
    sat: {
      brand: 'ᱯᱚᱨᱤᱥᱠᱟᱨ',
      drawer_title: 'ᱯᱚᱨᱤᱥᱠᱟᱨ ᱦᱚᱵᱽᱥ',
      hub_accountability: 'ᱫᱟᱭᱤᱛᱣᱚ', hub_stats: 'ᱰᱮᱴᱟ ᱟᱨ ᱞᱮᱠᱷᱟ', hub_action: 'ᱴᱨᱮᱠ ᱟᱨ ᱮᱥᱠᱮᱞᱮᱴ',
      hub_community: 'ᱜᱟᱶᱛᱟ', grp_tools: 'ᱰᱤᱨᱮᱠᱴᱚᱨᱤ ᱟᱨ RTI', grp_layers: 'ᱱᱟᱜᱚᱨᱤᱠ ᱥᱮᱵᱟ', grp_about: 'ᱵᱟᱵᱚᱛ ᱟᱨ ᱱᱤᱭᱚᱢ'
    }
  };

  function getLang() {
    try {
      var l = localStorage.getItem('kasa_lang') || 'en';
      return I18N[l] ? l : 'en';
    } catch (e) { return 'en'; }
  }

  function tr(key) {
    var l = getLang();
    return (I18N[l] && I18N[l][key]) || I18N.en[key] || key;
  }

  var PRIMARY = [
    { href: 'kasa.html#report', k: 'nav_report', hubs: ['layers'] },
    { href: 'case.html', k: 'nav_track', hubs: ['action'] },
    { href: 'accountability.html', k: 'nav_learn', hubs: ['accountability', 'stats', 'about'] },
    { href: 'communities.html', k: 'nav_community', hubs: ['community'] }
  ];

  var HUBS = {
    accountability: {
      k: 'hub_accountability',
      tabs: [
        { href: 'ward.html', k: 't_wards' },
        { href: 'ward-scorecard.html', k: 't_ward_scorecard' },
        { href: 'municipality.html', k: 't_municipality' },
        { href: 'mp.html', k: 't_mp' },
        { href: 'offices.html', k: 't_offices' },
        { href: 'promises.html', k: 't_promises' },
        { href: 'accountability.html', k: 't_sector_audit' },
        { href: 'reforms.html', k: 't_reforms' },
        { href: 'courts.html', k: 't_courts' },
        { href: 'court-delay.html', k: 't_court_delay' },
        { href: 'works.html', k: 't_works' },
        { href: 'money.html', k: 't_money' },
        { href: 'mlalad.html', k: 't_mlalad' }
      ]
    },
    stats: {
      k: 'hub_stats',
      tabs: [
        { href: 'analytics.html', k: 't_overview' },
        { href: 'districts.html', k: 't_districts' },
        { href: 'cities.html', k: 't_cities' },
        { href: 'data.html', k: 't_profile' },
        { href: 'record.html', k: 't_record' },
        { href: 'open-data.html', k: 't_opendata' }
      ]
    },
    action: {
      k: 'hub_action',
      tabs: [
        { href: 'case.html', k: 't_case' },
        { href: 'escalate.html', k: 't_escalate' },
        { href: 'rti-letter.html', k: 't_rtiletter' },
        { href: 'voice-rights.html', k: 't_voice_rights' },
        { href: 'rti.html', k: 't_rti' },
        { href: 'rti-vault.html', k: 't_rtivault' },
        { href: 'demands.html', k: 't_demands12' },
        { href: 'helplines.html', k: 't_helplines' },
        { href: 'scams.html', k: 't_scams' },
        { href: 'radar.html', k: 't_radar' },
        { href: 'bribe-log.html', k: 't_bribelog' },
        { href: 'anomalies.html', k: 't_anomalies' },
        { href: 'friction-map.html', k: 't_friction' },
        { href: 'health-check.html', k: 't_healthcheck' },
        { href: 'degree-guide.html', k: 't_degreeguide' }
      ]
    },
    community: {
      k: 'hub_community',
      tabs: [
        { href: 'communities.html', k: 't_groups' },
        { href: 'noticeboard.html', k: 't_demands' },
        { href: 'adopt.html', k: 't_adopt' },
        { href: 'ward-playbook.html', k: 't_playbook' },
        { href: 'digest.html', k: 't_digest' },
        { href: 'events.html', k: 't_events' },
        { href: 'jago.html', k: 't_jago' },
        { href: 'purulia-digest.html', k: 't_pdigest' },
        { href: 'calendar.html', k: 't_calendar' }
      ]
    },
    layers: {
      k: 'hub_layers',
      tabs: [
        { href: 'kasa.html', k: 't_allreports' },
        { href: 'toilets.html', k: 't_toilets' },
        { href: 'waste.html', k: 't_waste' },
        { href: 'schools.html', k: 't_schools' },
        { href: 'human-capital-audit.html', k: 't_human_capital' },
        { href: 'add-town.html', k: 't_addtown' }
      ]
    },
    admin: {
      k: 'hub_admin',
      tabs: [
        { href: 'admin.html', k: 't_mod' },
        { href: 'partner.html', k: 't_partner' }
      ]
    },
    about: {
      k: 'hub_about',
      tabs: [
        { href: 'index.html', k: 't_overview' },
        { href: 'solve.html', k: 't_solve' },
        { href: 'twin.html', k: 't_twin' },
        { href: 'blueprint.html', k: 't_blueprint' },
        { href: 'district-kit.html', k: 't_district_kit' },
        { href: 'how-it-works.html', k: 't_lifecycle' },
        { href: 'methodology.html', k: 't_how' },
        { href: 'faq.html', k: 't_faq' },
        { href: 'accessibility.html', k: 't_accessibility' },
        { href: 'rules.html', k: 't_rules' },
        { href: 'grievance.html', k: 't_grievance' },
        { href: 'privacy.html', k: 't_privacy' },
        { href: 'terms.html', k: 't_terms' },
        { href: 'changelog.html', k: 't_changelog' }
      ]
    }
  };

  function findActiveHub(page) {
    var keys = Object.keys(HUBS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var tabs = HUBS[k].tabs;
      for (var j = 0; j < tabs.length; j++) {
        if (tabs[j].href === page) return k;
      }
    }
    return null;
  }

  var activeHubKey = findActiveHub(path);

  var DRAWER_HUB_CARDS = [
    { href: 'ward.html', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>', k: 'hub_accountability', sub: 'Wards, MP, Works, Money' },
    { href: 'analytics.html', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>', k: 'hub_stats', sub: 'Districts, Record, Open Data' },
    { href: 'escalate.html', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10M12 3v18M3 7h18"/></svg>', k: 'hub_action', sub: 'Escalate, RTI, Helplines' },
    { href: 'communities.html', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>', k: 'hub_community', sub: 'Groups, Demands, Digest' }
  ];

  var DRAWER_GROUPS = [
    {
      k: 'grp_tools',
      items: [
        { href: 'solve.html', k: 't_solve', sub: '6-step loop to solve any civic problem' },
        { href: 'twin.html', k: 't_twin', sub: 'City corridor, land & drainage simulator' },
        { href: 'events.html', k: 't_events_pulse', sub: 'Runs, builders, cleanups & RSVP' },
        { href: 'jago.html', k: 't_jago_short', sub: 'Gaps, 20 BDOs, free skills & clubs' },
        { href: 'reforms.html', k: 't_reforms', sub: '9-sector open loophole & reform registry' },
        { href: 'courts.html', k: 't_courts', sub: 'Judiciary bottlenecks, AI audit & fixes' },
        { href: 'court-delay.html', k: 't_court_delay', sub: 'Dispute portals & adjournment counter' },
        { href: 'ward-scorecard.html', k: 't_ward_scorecard', sub: 'Sortable ward SLA & budget logger' },
        { href: 'voice-rights.html', k: 't_voice_rights', sub: 'BN/HI/EN voice router & RTI draft' },
        { href: 'demands.html', k: 't_demands_charter', sub: '12-point printable govt memorandum' },
        { href: 'power-tree.html', k: 't_powertree', sub: '3-step ladder for any civic problem' },
        { href: 'cadre.html', k: 't_cadre', sub: 'Serving officers & place of posting' },
        { href: 'audit.html', k: 't_audit', sub: 'Affidavit & serious-case audit' },
        { href: 'rti-ledger.html', k: 't_rtiledger', sub: 'Pending & overdue RTI requests' },
        { href: 'bribe-log.html', k: 't_bribelog', sub: 'Zero-PII fee vs. bribe pattern log' },
        { href: 'anomalies.html', k: 't_anomalies', sub: 'Objective public-record discrepancy rules' },
        { href: 'mlalad.html', k: 't_mlalad_short', sub: 'MLA & MP area funds + easy RTI' },
        { href: 'rti-vault.html', k: 't_rtivault_short', sub: 'Read & upload signed RTI replies' },
        { href: 'purulia-digest.html', k: 't_whatsapp_card', sub: 'Download 1080×1080 PNG briefing' }
      ]
    },
    {
      k: 'grp_layers',
      items: [
        { href: 'toilets.html', k: 't_toilets', sub: 'Usability checks & RTI status' },
        { href: 'waste.html', k: 't_waste', sub: 'Where the town’s waste goes' },
        { href: 'schools.html', k: 't_schools', sub: 'Resident-verified school checks' },
        { href: 'human-capital-audit.html', k: 't_human_capital', sub: 'Schools, Anganwadi & women safety logs' },
        { href: 'scams.html', k: 't_scams', sub: 'BillScan GST verifier & common scams' },
        { href: 'radar.html', k: 't_radar', sub: 'Local audit checks & photo verification' },
        { href: 'friction-map.html', k: 't_friction', sub: 'Log delays & red tape privately' },
        { href: 'health-check.html', k: 't_healthcheck', sub: 'Verify UPIR/IMR & draft CMOH complaints' },
        { href: 'degree-guide.html', k: 't_degreeguide', sub: 'EN/BN/HI medical title & scope guide' },
        { href: 'ward-playbook.html', k: 't_playbook', sub: '5-step weekly ward coordinator checklist' },
        { href: 'add-town.html', k: 't_addtown', sub: 'Expand Parishkar to a new town' }
      ]
    },
    {
      k: 'grp_about',
      items: [
        { href: 'index.html', k: 't_overview', sub: 'About Parishkar' },
        { href: 'how-it-works.html', k: 't_lifecycle', sub: '5-step photo-to-fix lifecycle' },
        { href: 'methodology.html', k: 't_how', sub: 'Verification & SLA rules' },
        { href: 'faq.html', k: 't_faq', sub: 'GPS, photos, SLA & appeals' },
        { href: 'accessibility.html', k: 't_accessibility', sub: 'Screen reader, contrast & access help' },
        { href: 'rules.html', k: 't_rules', sub: 'Community rules, Privacy & Terms' },
        { href: 'district-kit.html', k: 't_district_kit', sub: 'Generate a JSON pack for any district' },
        { href: 'changelog.html', k: 't_changelog', sub: 'Release & feature history' }
      ]
    }
  ];

  function currentTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    return (t === 'dark' || t === 'marauder') ? t : 'light';
  }

  function themeIconSvg(theme) {
    if (theme === 'dark') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18 3 21V6l6-3 6 3 6-3v15l-6 3-6-3Z"/><path d="M9 3v15M15 6v15"/></svg>';
    }
    if (theme === 'marauder') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    }
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }

  function themeNextLabel(theme) {
    if (theme === 'light') return 'Switch to dark mode';
    if (theme === 'dark') return "Switch to Marauder's Map theme";
    return 'Switch to light mode';
  }

  function nextTheme(theme) {
    if (theme === 'light') return 'dark';
    if (theme === 'dark') return 'marauder';
    return 'light';
  }

  function applyTheme(next) {
    if (next !== 'light' && next !== 'dark' && next !== 'marauder') next = 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('parishkar_theme', next);
      localStorage.setItem('kasa_theme', next);
    } catch (e) {}
    var btn = document.getElementById('psThemeBtn');
    if (btn) {
      btn.innerHTML = themeIconSvg(next);
      btn.setAttribute('aria-label', themeNextLabel(next));
      btn.title = next === 'marauder' ? "Marauder's Map theme" : (next === 'dark' ? 'Dark mode' : 'Light mode');
    }
  }

  function applyShellLang(lang) {
    if (!I18N[lang]) lang = 'en';
    document.documentElement.lang = lang;
    var nodes = document.querySelectorAll('[data-ps-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-ps-i18n');
      nodes[i].textContent = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    }
    var langBtns = document.querySelectorAll('.ps-lang button[data-ps-lang]');
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].setAttribute('aria-pressed', String(langBtns[j].getAttribute('data-ps-lang') === lang));
    }
  }

  function renderHubCardsHtml(includeAllLink) {
    var cards = '<div class="ps-hub-cards">' + DRAWER_HUB_CARDS.map(function (c) {
      return '<a class="ps-hub-card" href="' + c.href + '">' +
        '<span class="ps-hub-card-icon" aria-hidden="true">' + c.icon + '</span>' +
        '<span class="ps-hub-card-title" data-ps-i18n="' + c.k + '">' + tr(c.k) + '</span>' +
        '<span class="ps-hub-card-sub">' + c.sub + '</span>' +
      '</a>';
    }).join('') + '</div>';
    if (includeAllLink) {
      cards += '<a class="k-hubs-more" href="index.html"><span>All hubs &amp; tools</span><span aria-hidden="true">→</span></a>';
    }
    return cards;
  }

  function renderHubsHtml() {
    var cards = renderHubCardsHtml(false);
    var groups = DRAWER_GROUPS.map(function (g) {
      var items = g.items.map(function (it) {
        var active = it.href === path ? ' aria-current="page"' : '';
        return '<a class="ps-drawer-link" href="' + it.href + '"' + active + '>' +
          '<span class="ps-drawer-link-main">' +
            '<span class="ps-drawer-link-title" data-ps-i18n="' + it.k + '">' + tr(it.k) + '</span>' +
            '<span class="ps-drawer-link-sub">' + it.sub + '</span>' +
          '</span>' +
          '<span aria-hidden="true">›</span>' +
        '</a>';
      }).join('');
      return '<div class="ps-group-wrap"><p class="ps-group-label" data-ps-i18n="' + g.k + '">' + tr(g.k) + '</p><div class="ps-group-list">' + items + '</div></div>';
    }).join('');
    return cards + groups;
  }

  window.ParishkarHubs = { renderHtml: renderHubsHtml, renderCardsHtml: renderHubCardsHtml, cards: DRAWER_HUB_CARDS, groups: DRAWER_GROUPS, applyLang: applyShellLang };

  function mount() {
    if (!document.body) return;
    // Map view (kasa.html) mounts the shared Parishkar Hubs content inside its left drawer instead of a top nav bar.
    var slot = document.getElementById('k-hubs-slot');
    if (document.body.hasAttribute('data-app-layout') || slot) {
      if (slot) slot.innerHTML = renderHubCardsHtml(true);
      return;
    }
    document.body.classList.add('ps-mounted');

    // 1. Top Liquid Glass Navigation Bar
    var nav = document.createElement('nav');
    nav.className = 'ps-nav';
    nav.setAttribute('aria-label', 'Primary');

    var linksHtml = PRIMARY.map(function (item) {
      var baseHref = item.href.split('#')[0];
      var isCurrent = baseHref === path || (activeHubKey && item.hubs && item.hubs.indexOf(activeHubKey) !== -1);
      var active = isCurrent ? ' aria-current="page"' : '';
      return '<a class="ps-link" href="' + item.href + '"' + active + ' data-ps-i18n="' + item.k + '">' + tr(item.k) + '</a>';
    }).join('');

    var curTheme = currentTheme();
    var themeIcon = themeIconSvg(curTheme);
    nav.innerHTML =
      '<a class="ps-brand" href="kasa.html" aria-label="Parishkar Map">' +
        '<span class="ps-brand-dot" aria-hidden="true"></span>' +
        '<span data-ps-i18n="brand">' + tr('brand') + '</span>' +
      '</a>' +
      '<div class="ps-links">' + linksHtml + '</div>' +
      '<div class="ps-actions" id="psActions">' +
        '<button type="button" class="ps-icon-btn" id="psThemeBtn" aria-label="' + themeNextLabel(curTheme) + '" title="' + (curTheme === 'marauder' ? "Marauder's Map theme" : (curTheme === 'dark' ? 'Dark mode' : 'Light mode')) + '">' + themeIcon + '</button>' +
        '<a class="ps-cta" href="kasa.html#report" data-ps-i18n="cta_report">' + tr('cta_report') + '</a>' +
        '<button type="button" class="ps-icon-btn" id="psMoreBtn" aria-label="Open menu" aria-expanded="false" aria-controls="psDrawer">☰ <span data-ps-i18n="btn_more">' + tr('btn_more') + '</span></button>' +
      '</div>';

    // 2. Segmented Liquid Glass Hub Sub-Navigation Bar
    var hubBar = null;
    if (activeHubKey && HUBS[activeHubKey]) {
      var hub = HUBS[activeHubKey];
      hubBar = document.createElement('nav');
      hubBar.className = 'ps-hub-bar';
      hubBar.setAttribute('aria-label', tr(hub.k));
      var tabsHtml = hub.tabs.map(function (t) {
        var active = t.href === path ? ' aria-current="page"' : '';
        return '<a class="ps-hub-tab" href="' + t.href + '"' + active + ' data-ps-i18n="' + t.k + '">' + tr(t.k) + '</a>';
      }).join('');
      hubBar.innerHTML =
        '<div class="ps-hub-inner">' +
          '<span class="ps-hub-kicker" data-ps-i18n="' + hub.k + '">' + tr(hub.k) + '</span>' +
          tabsHtml +
        '</div>';
    }

    // 2b. Accessible Sub-Page Breadcrumbs (Home › Hub › Current Page)
    var crumbNav = null;
    if (path !== 'index.html' && activeHubKey && HUBS[activeHubKey]) {
      var activeHub = HUBS[activeHubKey];
      var activeTab = null;
      for (var ci = 0; ci < activeHub.tabs.length; ci++) {
        if (activeHub.tabs[ci].href === path) { activeTab = activeHub.tabs[ci]; break; }
      }
      var hubHomeHref = activeHub.tabs[0] ? activeHub.tabs[0].href : 'index.html';
      crumbNav = document.createElement('nav');
      crumbNav.className = 'ps-breadcrumb';
      crumbNav.setAttribute('aria-label', 'Breadcrumb');
      crumbNav.style.cssText = 'max-width:1180px;margin:0 auto;padding:8px 18px 2px;font-size:12.5px;color:var(--text-secondary,#374151);display:flex;flex-wrap:wrap;align-items:center;gap:6px;';
      crumbNav.innerHTML =
        '<a href="index.html" style="color:var(--accent-primary,#1D4ED8);text-decoration:none;font-weight:600;" data-ps-i18n="bc_home">' + tr('bc_home') + '</a>' +
        '<span aria-hidden="true">›</span>' +
        '<a href="' + hubHomeHref + '" style="color:var(--accent-primary,#1D4ED8);text-decoration:none;font-weight:600;" data-ps-i18n="' + activeHub.k + '">' + tr(activeHub.k) + '</a>' +
        (activeTab ? '<span aria-hidden="true">›</span><span aria-current="page" style="font-weight:700;color:var(--text-primary,#111827);" data-ps-i18n="' + activeTab.k + '">' + tr(activeTab.k) + '</span>' : '');
    }
    if (crumbNav) document.body.prepend(crumbNav);
    if (hubBar) document.body.prepend(hubBar);
    document.body.prepend(nav);

    // 0. GIGW 3.0 / WCAG 2.1 AA Skip-to-Main-Content bypass link
    var mainTarget = document.querySelector('main, #main-content, .wrap, .of-wrap, .an-wrap, .mp');
    if (mainTarget) {
      if (!mainTarget.id) mainTarget.id = 'ps-main-content';
      if (!mainTarget.hasAttribute('tabindex')) mainTarget.setAttribute('tabindex', '-1');
      var skipLink = document.createElement('a');
      skipLink.className = 'ps-skip-link';
      skipLink.href = '#' + mainTarget.id;
      skipLink.setAttribute('data-ps-i18n', 'skip_main');
      skipLink.textContent = tr('skip_main');
      document.body.prepend(skipLink);
    }

    if (hubBar) {
      var activePill = hubBar.querySelector('.ps-hub-tab[aria-current="page"]');
      if (activePill && typeof activePill.scrollIntoView === 'function') {
        activePill.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      }
    }

    // Sync or mount EN/BN/HI language switcher (hoist .pl-lang, .cm-lang, or .pr-lang out of hidden nav)
    var existingLang = document.querySelector('.pl-lang, .cm-lang, .pr-lang');
    var actions = document.getElementById('psActions');
    if (existingLang && actions) {
      actions.prepend(existingLang);
      var langTop = document.querySelector('.pl-lang-top');
      if (langTop && !langTop.children.length) langTop.remove();
      document.addEventListener('pagelang', function (e) {
        applyShellLang((e && e.detail) || getLang());
      });
    } else if (actions) {
      var langBox = document.createElement('div');
      langBox.className = 'ps-lang';
      langBox.setAttribute('role', 'group');
      langBox.setAttribute('aria-label', 'Language');
      langBox.innerHTML =
        '<button type="button" data-ps-lang="en">EN</button>' +
        '<button type="button" data-ps-lang="bn">বাংলা</button>' +
        '<button type="button" data-ps-lang="hi">हिं</button>' +
        '<button type="button" data-ps-lang="sat" title="ᱥᱟᱱᱛᱟᱲᱤ (Santali)">ᱥᱟᱱ</button>';
      langBox.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-ps-lang]');
        if (!b) return;
        var next = b.getAttribute('data-ps-lang');
        try { localStorage.setItem('kasa_lang', next); } catch (err) {}
        applyShellLang(next);
        document.dispatchEvent(new CustomEvent('parishkar:lang', { detail: next }));
      });
      actions.prepend(langBox);
    }

    // 3. Contextual Action Strip on case.html
    if (path === 'case.html') {
      var strip = document.createElement('section');
      strip.className = 'ps-action-strip';
      strip.setAttribute('aria-label', 'Case next actions');
      strip.innerHTML =
        '<div>' +
          '<p class="ps-action-strip-title" data-ps-i18n="case_title">' + tr('case_title') + '</p>' +
          '<p class="ps-action-strip-sub" data-ps-i18n="case_sub">' + tr('case_sub') + '</p>' +
        '</div>' +
        '<div class="ps-action-pills">' +
          '<a class="ps-action-pill" href="escalate.html"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10M12 3v18M3 7h18"/></svg> <span data-ps-i18n="t_escalate">' + tr('t_escalate') + '</span></a>' +
          '<a class="ps-action-pill" href="rti-letter.html"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg> <span data-ps-i18n="t_rtiletter">' + tr('t_rtiletter') + '</span></a>' +
          '<a class="ps-action-pill" href="rti.html"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg> <span data-ps-i18n="t_rti">' + tr('t_rti') + '</span></a>' +
          '<a class="ps-action-pill" href="helplines.html"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> <span data-ps-i18n="t_helplines">' + tr('t_helplines') + '</span></a>' +
        '</div>';
      (document.querySelector('main') || document.body).appendChild(strip);
    }

    // 4. Streamlined Slide-Out Liquid Glass Drawer
    var backdrop = document.createElement('div');
    backdrop.className = 'ps-backdrop';
    backdrop.id = 'psBackdrop';

    var drawer = document.createElement('aside');
    drawer.className = 'ps-drawer';
    drawer.id = 'psDrawer';
    drawer.setAttribute('aria-label', 'All Parishkar hubs');
    drawer.setAttribute('aria-hidden', 'true');

    var cardsHtml = '<div class="ps-hub-cards">' + DRAWER_HUB_CARDS.map(function (c) {
      return '<a class="ps-hub-card" href="' + c.href + '">' +
        '<span class="ps-hub-card-icon" aria-hidden="true">' + c.icon + '</span>' +
        '<span class="ps-hub-card-title" data-ps-i18n="' + c.k + '">' + tr(c.k) + '</span>' +
        '<span class="ps-hub-card-sub">' + c.sub + '</span>' +
      '</a>';
    }).join('') + '</div>';

    var groupsHtml = DRAWER_GROUPS.map(function (g) {
      var items = g.items.map(function (it) {
        var active = it.href === path ? ' aria-current="page"' : '';
        return '<a class="ps-drawer-link" href="' + it.href + '"' + active + '>' +
          '<span class="ps-drawer-link-main">' +
            '<span class="ps-drawer-link-title" data-ps-i18n="' + it.k + '">' + tr(it.k) + '</span>' +
            '<span class="ps-drawer-link-sub">' + it.sub + '</span>' +
          '</span>' +
          '<span aria-hidden="true">›</span>' +
        '</a>';
      }).join('');
      return '<div><p class="ps-group-label" data-ps-i18n="' + g.k + '">' + tr(g.k) + '</p><div class="ps-group-list">' + items + '</div></div>';
    }).join('');

    drawer.innerHTML =
      '<div class="ps-drawer-head">' +
        '<span class="ps-drawer-title" data-ps-i18n="drawer_title">' + tr('drawer_title') + '</span>' +
        '<button type="button" class="ps-icon-btn" id="psDrawerClose" aria-label="Close menu"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
      '</div>' +
      '<div class="ps-drawer-body">' + cardsHtml + groupsHtml + '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    // 5. Floating Mobile Bottom Tab Bar
    var tabs = document.createElement('nav');
    tabs.className = 'ps-tabs';
    tabs.setAttribute('aria-label', 'Mobile navigation');
    tabs.innerHTML =
      '<a class="ps-tab" href="kasa.html"' + (path === 'kasa.html' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">🗺️</span><span data-ps-i18n="nav_map">' + tr('nav_map') + '</span></a>' +
      '<a class="ps-tab ps-tab-report" href="kasa.html#report"><span class="ps-tab-icon" aria-hidden="true">📷</span><span data-ps-i18n="tab_report">' + tr('tab_report') + '</span></a>' +
      '<a class="ps-tab" href="ward.html"' + (activeHubKey === 'accountability' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">📊</span><span data-ps-i18n="nav_wards">' + tr('nav_wards') + '</span></a>' +
      '<a class="ps-tab" href="case.html"' + (activeHubKey === 'action' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">🔍</span><span data-ps-i18n="nav_track">' + tr('nav_track') + '</span></a>' +
      '<button type="button" class="ps-tab" id="psTabMore" aria-controls="psDrawer" aria-expanded="false"><span class="ps-tab-icon" aria-hidden="true">⋯</span><span data-ps-i18n="btn_more">' + tr('btn_more') + '</span></button>';
    document.body.appendChild(tabs);

    // 6. Interactions
    function setDrawer(open) {
      drawer.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      var mb = document.getElementById('psMoreBtn');
      var tb = document.getElementById('psTabMore');
      if (mb) mb.setAttribute('aria-expanded', String(open));
      if (tb) tb.setAttribute('aria-expanded', String(open));
    }

    document.getElementById('psThemeBtn').addEventListener('click', function () {
      applyTheme(nextTheme(currentTheme()));
    });
    document.getElementById('psMoreBtn').addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('is-open'));
    });
    document.getElementById('psTabMore').addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('is-open'));
    });
    document.getElementById('psDrawerClose').addEventListener('click', function () {
      setDrawer(false);
    });
    backdrop.addEventListener('click', function () {
      setDrawer(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false);
    });

    // Floating Back-to-Top button
    var topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'ps-top-btn';
    topBtn.setAttribute('aria-label', 'Back to top');
    topBtn.title = 'Back to top';
    topBtn.textContent = '↑';
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.body.appendChild(topBtn);

    // Offline indicator pill
    var offPill = document.createElement('div');
    offPill.className = 'ps-offline-pill';
    offPill.setAttribute('role', 'status');
    offPill.setAttribute('data-ps-i18n', 'offline');
    offPill.textContent = tr('offline');
    document.body.appendChild(offPill);
    function syncOnline() {
      offPill.classList.toggle('is-visible', navigator.onLine === false);
    }
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    syncOnline();

    // Dynamic sticky scroll-padding-top for anchor jumps
    document.documentElement.classList.add('ps-has-shell');
    function syncStickyOffset() {
      var h = nav.offsetHeight + (hubBar ? hubBar.offsetHeight : 0) + 12;
      document.documentElement.style.setProperty('--ps-sticky-offset', h + 'px');
    }
    syncStickyOffset();
    window.addEventListener('resize', syncStickyOffset, { passive: true });

    // Wrap raw tables in responsive horizontal scroll containers
    var tables = document.querySelectorAll('table');
    for (var ti = 0; ti < tables.length; ti++) {
      var tbl = tables[ti];
      if (!tbl.closest('.ps-table-wrap, .table-wrap, .dt-wrap')) {
        var wrap = document.createElement('div');
        wrap.className = 'ps-table-wrap';
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
      }
    }

    // Shared utility strip (Share, Copy link, Print, Verify claims, Report an error)
    if (path !== 'index.html' && path !== 'admin.html' && path !== 'poster.html') {
      var utilBar = document.createElement('section');
      utilBar.className = 'ps-util-bar';
      utilBar.setAttribute('aria-label', tr('util_h'));
      var shareUrl = location.href.split('#')[0];
      var waHref = 'https://wa.me/?text=' + encodeURIComponent((document.title || 'Parishkar') + ' — ' + shareUrl);
      utilBar.innerHTML =
        '<span class="ps-util-label" data-ps-i18n="util_h">' + tr('util_h') + '</span>' +
        '<div class="ps-util-actions">' +
          '<a class="ps-util-btn" href="' + waHref + '" target="_blank" rel="noopener noreferrer" data-ps-i18n="util_wa">' + tr('util_wa') + '</a>' +
          '<button type="button" class="ps-util-btn" id="psUtilCopy" data-ps-i18n="util_copy">' + tr('util_copy') + '</button>' +
          '<button type="button" class="ps-util-btn" id="psUtilPrint" data-ps-i18n="util_print">' + tr('util_print') + '</button>' +
          '<a class="ps-util-btn" href="verify.html" data-ps-i18n="util_verify">' + tr('util_verify') + '</a>' +
          '<a class="ps-util-btn" href="grievance.html" data-ps-i18n="util_fix">' + tr('util_fix') + '</a>' +
        '</div>';
      var host = document.querySelector('main') || document.body;
      host.appendChild(utilBar);
      var copyBtn = document.getElementById('psUtilCopy');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          var done = function () {
            copyBtn.textContent = tr('util_copied');
            setTimeout(function () { copyBtn.textContent = tr('util_copy'); }, 1800);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).then(done).catch(function () {});
          }
        });
      }
      var printBtn = document.getElementById('psUtilPrint');
      if (printBtn) {
        printBtn.addEventListener('click', function () { window.print(); });
      }
    }

    // Universal GIGW 3.0 / DPDP Act 2023 Accountability Footer (when page has no <footer>)
    if (!document.querySelector('footer')) {
      var foot = document.createElement('footer');
      foot.className = 'ps-footer';
      foot.setAttribute('aria-label', 'Site governance and accountability');
      foot.innerHTML =
        '<div class="ps-footer-inner">' +
          '<span class="ps-footer-meta"><strong>Parishkar</strong> · Last reviewed: <time datetime="2026-12-23">23 December 2026</time></span>' +
          '<nav class="ps-footer-links" aria-label="Governance links">' +
            '<a href="how-it-works.html">How it works</a>' +
            '<a href="methodology.html">Methodology</a>' +
            '<a href="faq.html">Help &amp; FAQ</a>' +
            '<a href="accessibility.html">Accessibility</a>' +
            '<a href="open-data.html">Open Data</a>' +
            '<a href="about.html">About</a>' +
            '<a href="grievance.html">Grievance Officer</a>' +
            '<a href="privacy.html">DPDP Privacy</a>' +
            '<a href="rules.html#lifecycle-policies">CAP / CRP / CMAP</a>' +
          '</nav>' +
        '</div>';
      document.body.appendChild(foot);
    }

    // Apply initial language state
    applyShellLang(getLang());

    // Scroll compression + Back-to-top visibility
    var compact = false;
    var showTop = false;
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      var shouldCompact = y > 24;
      if (shouldCompact !== compact) {
        compact = shouldCompact;
        nav.classList.toggle('ps-compact', compact);
      }
      var shouldShowTop = y > 480;
      if (shouldShowTop !== showTop) {
        showTop = shouldShowTop;
        topBtn.classList.toggle('is-visible', showTop);
      }
    }, { passive: true });
    // Propagate active city pack (?pack=<slug>) across shared internal links
    try {
      var qm = String(window.location.search || '').match(/[?&]pack=([a-zA-Z0-9_-]+)/);
      var activeSlug = '';
      if (qm) {
        activeSlug = qm[1].toLowerCase().replace(/_/g, '-');
        if (/^[a-z0-9-]+$/.test(activeSlug)) {
          if (activeSlug === 'purulia') localStorage.removeItem('pk_active_pack_v1');
          else localStorage.setItem('pk_active_pack_v1', activeSlug);
        }
      } else {
        activeSlug = String(localStorage.getItem('pk_active_pack_v1') || '');
      }
      if (activeSlug && activeSlug !== 'purulia' && /^[a-z0-9-]+$/.test(activeSlug)) {
        var homeOnly = /^(?:[a-z]+-digest|jago|events)\.html(?:[?#]|$)/i;
        document.querySelectorAll('a[href]').forEach(function (a) {
          var raw = String(a.getAttribute('href') || '').trim();
          if (homeOnly.test(raw)) {
            a.setAttribute('hidden', '');
            a.style.display = 'none';
            return;
          }
          if (!raw || /^(?:[a-z]+:|\/\/|#)/i.test(raw) || /[?&]pack=/i.test(raw)) return;
          var hi = raw.indexOf('#');
          var hash = hi >= 0 ? raw.slice(hi) : '';
          var base = hi >= 0 ? raw.slice(0, hi) : raw;
          if (!/\.html(?:\?|$)/i.test(base)) return;
          a.setAttribute('href', base + (base.indexOf('?') >= 0 ? '&' : '?') + 'pack=' + encodeURIComponent(activeSlug) + hash);
        });
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
