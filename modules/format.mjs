import { NEARBY_ZONE_KM } from './geography.mjs';
import { scenarioGrowth, scenarioBaseGrowth, TRANSPORT_DELAY_YEARS } from './simulation.mjs';

export const $ = id => document.getElementById(id);
export function escapeHtml(value) {
  return String(value).replace(
    /[&<>'"]/g,
    character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]
  );
}

const copy = {
  en: {
    title: 'Understand Baku property',
    subtitle: 'Explore what could change in Baku and test both gains and losses.',
    search: 'Search a place\u2026',
    searchLabel: 'Search Baku and Absheron places',
    showMe: '\u25b6 Show me (1 minute)',
    year: 'Map year',
    dataChecked: 'Map checked',
    projectStatus: 'Projects checked',
    scenarioBaseline: 'Scenario baseline',
    pricesUndated: 'Prices undated',
    skip: 'Skip map',
    mapUnavailable:
      'The map needs WebGL2, which is unavailable in this browser. Search or select an area to explore prices and risks.',
    directoryTitle: 'Explore areas',
    directoryPrompt: 'Choose an area to see its prices, evidence and main risks.',
    unverifiedPin: 'Location unverified. The map is needed to check for water before showing nearby prices.',
    sharedPin: 'Shared pin',
    layers: 'Layers',
    rayons: 'District borders',
    areas: 'Investment spots',
    metro: 'Metro',
    heat: 'Price changes by area',
    rayonBoundary: 'District borders',
    approxArea: 'Investment spots',
    metroLegend: 'Mapped stations · Baku 2036 scenario routes (dashed until their scenario year)',
    evidenceLegend: 'How sure is this?',
    builtLegend: 'Already built',
    contractedLegend: 'Being built now',
    programmedLegend: 'Government plan',
    privateLegend: 'Company promise',
    kicker: 'SELECTED PLACE',
    emptyTitle: 'Tap a circle to see what’s coming',
    emptyIntro: 'Or tap anywhere to find out where you are.',
    guidanceChooseLabel: 'Start here',
    guidanceChooseText: 'Search for a place or tap the map.',
    guidanceSelectedLabel: 'Next',
    guidanceSelectedText: 'Review the evidence and main risk before comparing this place.',
    administrative: 'District',
    investment: 'Investment spot',
    nearestMetro: 'Nearest mapped metro (straight line)',
    centralBaku: 'Central Baku',
    airport: 'Airport',
    coordinates: 'Coordinates',
    outsideCoverage:
      'No investment spot within ' + NEARBY_ZONE_KM + ' km. Select a map circle to see its prices and risks.',
    unknownDistrict: 'District unavailable',
    noRayon: 'That’s the sea',
    noZone: 'No nearby spot',
    noMetro: 'No station nearby',
    rayonNote:
      'District borders show official administrative geography. Investment spots are approximate, not property boundaries.',
    clear: 'Clear',
    closeDetails: 'Close',
    collapseDetails: 'Hide details',
    hidePanel: 'Hide panel',
    showPanel: 'Show panel',
    showDetails: 'Review evidence and risk',
    showDetailsFor: 'Review evidence and risk for',
    locationDetails: 'Location details',
    loading: 'Loading map data\u2026',
    mapVisible: 'Map is visible; loading details\u2026',
    ready: 'Click a location to identify its geography',
    error: 'We couldn\u2019t load the map data. Please refresh and try again.',
    validation: 'We couldn\u2019t validate the map data. Please refresh and try again.',
    retry: 'Retry',
    searchEmpty: 'No local place matched that search.'
  },
  tr: {
    title: 'Bakü gayrimenkulünü anlayın',
    subtitle: 'Bakü’de nelerin değişebileceğini inceleyin, kazanç ve kayıp senaryolarını deneyin.',
    search: 'Bir yer aray\u0131n\u2026',
    searchLabel: 'Bak\u00fc ve Ab\u015feron yerlerini aray\u0131n',
    showMe: '\u25b6 Göster (1 dakika)',
    year: 'Harita yılı',
    dataChecked: 'Harita kontrolü',
    projectStatus: 'Proje kontrolü',
    scenarioBaseline: 'Senaryo başlangıcı',
    pricesUndated: 'Fiyat tarihi bilinmiyor',
    skip: 'Haritay\u0131 ge\u00e7',
    mapUnavailable:
      'Harita için gereken WebGL2 bu tarayıcıda kullanılamıyor. Fiyatları ve riskleri incelemek için arama yapın veya bir bölge seçin.',
    directoryTitle: 'Bölgeleri keşfedin',
    directoryPrompt: 'Fiyatları, kaynakları ve başlıca riskleri görmek için bir bölge seçin.',
    unverifiedPin:
      'Konum doğrulanamadı. Yakındaki fiyatları göstermek için önce noktanın denizde olup olmadığı haritadan kontrol edilmelidir.',
    sharedPin: 'Paylaşılan konum',
    layers: 'Katmanlar',
    rayons: 'İlçe sınırları',
    areas: 'Yatırım noktaları',
    metro: 'Metro',
    heat: 'Bölgelere göre fiyat değişimi',
    rayonBoundary: 'İlçe sınırları',
    approxArea: 'Yatırım noktaları',
    metroLegend: 'Haritalanan istasyonlar · Bakü 2036 senaryo hatları (senaryo yılına kadar kesik)',
    evidenceLegend: 'Ne kadar emin olabiliriz?',
    builtLegend: 'Zaten yapıldı',
    contractedLegend: 'Şimdi yapılıyor',
    programmedLegend: 'Devlet planı',
    privateLegend: 'Şirket sözü',
    kicker: 'SE\u00c7\u0130LEN YER',
    emptyTitle: 'Bir daireye dokunarak ne olacağını görün',
    emptyIntro: 'Ya da nerede olduğunuzu öğrenmek için haritada herhangi bir yere dokunun.',
    guidanceChooseLabel: 'Buradan başlayın',
    guidanceChooseText: 'Bir yer arayın veya haritaya dokunun.',
    guidanceSelectedLabel: 'Sıradaki adım',
    guidanceSelectedText: 'Bu yeri karşılaştırmadan önce kanıtları ve ana riski inceleyin.',
    administrative: 'İlçe',
    investment: 'Yatırım noktası',
    nearestMetro: 'Haritadaki en yakın metro (kuş uçuşu)',
    centralBaku: 'Bakü merkezi',
    airport: 'Havalimanı',
    coordinates: 'Koordinatlar',
    outsideCoverage:
      NEARBY_ZONE_KM + ' km içinde yatırım noktası yok. Fiyatları ve riskleri görmek için haritada bir daire seçin.',
    unknownDistrict: 'İlçe bilgisi yok',
    noRayon: 'Burası deniz',
    noZone: 'Yakında yatırım noktası yok',
    noMetro: 'Yakında istasyon yok',
    rayonNote:
      'İlçe sınırları resmi idari coğrafyayı gösterir. Yatırım noktaları yaklaşık alanlardır; mülk sınırı değildir.',
    clear: 'Temizle',
    closeDetails: 'Kapat',
    collapseDetails: 'Ayrıntıları gizle',
    hidePanel: 'Paneli gizle',
    showPanel: 'Paneli göster',
    showDetails: 'Kanıt ve riski incele',
    showDetailsFor: 'Kanıt ve riski incele:',
    locationDetails: 'Konum ayrıntıları',
    loading: 'Harita verileri y\u00fckleniyor\u2026',
    mapVisible: 'Harita görünür; ayrıntılar yükleniyor\u2026',
    ready: 'Co\u011frafyay\u0131 tan\u0131mlamak i\u00e7in bir yere t\u0131klay\u0131n',
    error: 'Harita verilerini y\u00fckleyemedik. L\u00fctfen sayfay\u0131 yenileyin ve tekrar deneyin.',
    validation: 'Harita verilerini do\u011frulayamad\u0131k. L\u00fctfen sayfay\u0131 yenileyin ve tekrar deneyin.',
    retry: 'Yeniden deneyin',
    searchEmpty: 'Yerel gazetteer e\u015fle\u015fme bulamad\u0131.'
  }
};

export function createFormatters(state) {
  function scenarioNumber(value) {
    return Math.abs(value).toLocaleString(state.lang, { maximumFractionDigits: 1 });
  }

  const tr = () => copy[state.lang];

  function atlasCopy() {
    return state.data?.content?.[state.lang] || { ui: copy[state.lang], labels: {} };
  }

  function transportSchedule() {
    const turkish = state.lang === 'tr';
    if (state.scenarios.infra === 'late') {
      return turkish
        ? `Bu senaryoda planlanan ulaşım projeleri ${TRANSPORT_DELAY_YEARS} yıl gecikiyor.`
        : `This scenario delays planned transport openings by ${TRANSPORT_DELAY_YEARS} years.`;
    }
    if (state.scenarios.infra === 'cancelled') {
      return turkish
        ? 'Bu senaryoda planlanan istasyonlar, hatlar ve ulaşım projeleri hariç tutulur.'
        : 'This scenario excludes planned stations, routes and transport events.';
    }
    return turkish
      ? 'Planlanan ulaşım projeleri atlas takvimini izler.'
      : 'Planned transport follows the atlas timetable.';
  }

  function timelineText(year, original) {
    if (state.scenarios.infra === 'on') return original;
    const events = state.events.filter(event => event.y === year);
    if (
      !events.some(event => event.transport) &&
      !atlasCopy().events?.some(event => event.transport && event.y === year)
    ) {
      return original;
    }
    return [transportSchedule(), ...events.map(event => event[state.lang])].join(' · ');
  }

  function statusLabel(status) {
    const labels = atlasCopy().labels || {};
    if (status === 'done') return labels.built || 'Built / underway';
    if (status === 'fund') return labels.funded || 'Funded / committed';
    if (status === 'plan') return labels.planned || 'Planned';
    return labels.scenario || 'Scenario only';
  }

  function evidenceStatusLabel(status) {
    const labels = atlasCopy().labels || {};
    const fallback =
      state.lang === 'tr'
        ? {
            operational: 'Zaten yapıldı',
            contracted: 'Şimdi yapılıyor',
            programmed: 'Devlet planı',
            'private-plan': 'Şirket sözü',
            concept: 'Uzun vadeli fikir'
          }
        : {
            operational: 'Already built',
            contracted: 'Being built now',
            programmed: 'Government plan',
            'private-plan': 'Company promise',
            concept: 'Long-range idea'
          };
    return fallback[status] || labels[status] || status;
  }

  function scenarioOptionLabel(ui, group, option) {
    const turkish = state.lang === 'tr';
    if (group === 'market') {
      const names = turkish
        ? { guarded: 'Temkinli', flat: 'Yatay', downturn: 'Arz fazlası', crash: 'Sert düşüş', upside: 'İyimser' }
        : { guarded: 'Cautious', flat: 'Flat', downturn: 'Oversupply', crash: 'Crash', upside: 'Upside' };
      return names[option];
    }
    if (option === 'cancelled') return turkish ? 'İptal edilir' : 'Cancelled';
    const keys = {
      oil: { norm: 'scNorm', bad: 'scBad', good: 'scGood' },
      infra: { on: 'scOn', late: 'scLate' },
      cur: { stable: 'scStable', weak: 'scWeak' }
    };
    return ui[keys[group][option]] || option;
  }

  function noGrowthLabel(zone) {
    if (zone.kind === 'apt') return state.lang === 'tr' ? 'Daire için tahmin yok' : 'No apartment estimate';
    return state.lang === 'tr' ? 'Arsa için tahmin yok' : 'No land estimate';
  }

  function noGrowthNote(zone) {
    if (state.lang === 'tr') {
      const type = zone.growthKind === 'land' ? 'arsa' : 'daire';
      return (
        'Bu bölgedeki artış varsayımı yalnızca ' +
        type +
        ' için geçerli. Satış tutarını hesaplamak için Yatay, Arz fazlası veya Sert düşüş senaryosunu seçin.'
      );
    }
    const type = zone.growthKind === 'land' ? 'land' : 'apartments';
    return (
      'The growth assumption here applies only to ' +
      type +
      '. Choose Flat, Oversupply or Crash in Scenarios to estimate a sale price.'
    );
  }

  function scenarioProjection(zone) {
    const growth = scenarioGrowth(zone, state.scenarios);
    if (growth === null) return noGrowthLabel(zone);
    const original = state.scenarios.market === 'upside' && growth === scenarioBaseGrowth(zone);
    const qualifier = original ? (zone[state.lang] || zone.en).proj : '';
    return formatScenarioPercent(growth, true) + ' ' + (qualifier || (state.lang === 'tr' ? 'senaryo' : 'scenario'));
  }

  function formatScenarioPercent(value, signed = false) {
    const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
    const number = scenarioNumber(value);
    return sign + (state.lang === 'tr' ? '%' + number : number + '%');
  }

  function formatScenarioDelta(value) {
    const labels = atlasCopy().labels || {};
    const unit = labels.scenarioPercentagePoints || (state.lang === 'tr' ? 'yüzde puan' : 'percentage points');
    const sign = value < 0 ? '−' : value > 0 ? '+' : '';
    return sign + scenarioNumber(value) + ' ' + unit;
  }

  function formatMoney(value) {
    return '$' + Math.round(Number(value) || 0).toLocaleString(state.lang === 'tr' ? 'tr-TR' : 'en-US');
  }

  function formatUnitPrice(value) {
    return '$' + value.toLocaleString(state.lang, { maximumFractionDigits: 2 });
  }

  function marketRange(zone) {
    if (!zone.med) return state.lang === 'tr' ? 'Fiyat aralığı yok' : 'No price range';
    return zone.med.map(formatUnitPrice).join('–') + ' / m²';
  }

  function marketContext() {
    const note =
      state.lang === 'tr'
        ? 'Fiyat tarihi ve örnek sayısı bilinmiyor. Doğrulanmış yerel satış verisi yok.'
        : 'Price date and sample size unknown. No verified local sales data.';
    return '<p class="market-context">' + note + '</p>';
  }

  function comparisonPropertyType(zone) {
    const labels = atlasCopy().labels || {};
    if (!['apt', 'land'].includes(zone.kind)) return state.lang === 'tr' ? 'Tür bilinmiyor' : 'Type unknown';
    return zone.kind === 'land'
      ? labels.comparisonLand || (state.lang === 'tr' ? 'Arsa' : 'Land')
      : labels.comparisonApartment || (state.lang === 'tr' ? 'Daire' : 'Apartment');
  }

  function zoneEvidenceStrength(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.evidence) ? zone.evidence : [];
    if (!items.length) return labels.noEvidence || (state.lang === 'tr' ? 'Kaynak yok' : 'No sources attached');
    const confidence = items.every(item => item.confidence === 'high')
      ? 'high'
      : items.some(item => item.confidence === 'low')
        ? 'low'
        : 'medium';
    const sourceWord = labels.sourceCount || (state.lang === 'tr' ? 'kaynak' : 'sources');
    return items.length + ' ' + sourceWord + ' · ' + (labels[confidence] || confidence);
  }

  return {
    tr,
    atlasCopy,
    transportSchedule,
    timelineText,
    statusLabel,
    evidenceStatusLabel,
    scenarioOptionLabel,
    scenarioProjection,
    noGrowthLabel,
    noGrowthNote,
    formatScenarioPercent,
    formatScenarioDelta,
    formatMoney,
    formatUnitPrice,
    marketRange,
    marketContext,
    comparisonPropertyType,
    zoneEvidenceStrength
  };
}
