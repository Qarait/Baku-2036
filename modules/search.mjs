import { localizedName, languageIndex } from './language.mjs';
import { $, escapeHtml } from './format.mjs';

export function createSearch(state, format, { selectZone, selectPlace, revealSelection }) {
  const { tr } = format;

  const placeTypes = {
    'investment-zone': ['Investment spot', 'Yatırım noktası', 'İnvestisiya ərazisi'],
    city: ['City', 'Şehir', 'Şəhər'],
    town: ['Town', 'Kasaba', 'Qəsəbə'],
    village: ['Village', 'Köy', 'Kənd'],
    suburb: ['Suburb', 'Semt', 'Şəhərətrafı ərazi'],
    neighbourhood: ['Neighbourhood', 'Mahalle', 'Məhəllə'],
    settlement: ['Settlement', 'Yerleşim', 'Yaşayış məntəqəsi'],
    hamlet: ['Hamlet', 'Mezra', 'Kiçik kənd'],
    locality: ['Locality', 'Mevki', 'Ərazi'],
    square: ['Square', 'Meydan', 'Meydan'],
    state: ['Region', 'Bölge', 'Bölgə'],
    center: ['City centre', 'Şehir merkezi', 'Şəhər mərkəzi'],
    airport: ['Airport', 'Havalimanı', 'Hava limanı'],
    resort: ['Resort', 'Tatil beldesi', 'İstirahət mərkəzi'],
    port: ['Port', 'Liman', 'Liman']
  };

  const searchAliases = {
    whitecity: ['Ağ Şəhər', 'Ag Sheher', 'Xatai'],
    yasamal: ['Yeni Yasamal'],
    mohammadi: ['Məmmədli', 'Mehemmedli'],
    khojasan: ['Xocahəsən'],
    sabail: ['Sabayil'],
    airport: ['Havalimanı', 'Havaalanı', 'Hava limanı', 'Aeroport'],
    alat: ['Alyat'],
    khirdalan: ['Xırdalan'],
    mardakan: ['Mərdəkan', 'Şüvəlan'],
    zikh: ['Zığ', 'Zigh']
  };

  const searchName = place => localizedName(place, state.lang);

  function searchType(place) {
    if (place.type === 'metro-station') return format.stationLabel(place);
    const names = placeTypes[place.type] || ['Place', 'Yer', 'Yer'];
    return names[languageIndex(state.lang)];
  }

  function searchKey(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i')
      .replace(/ə/g, 'e')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function searchPlaces(query) {
    const needle = searchKey(query);
    if (!needle || !state.ready) return [];
    // An atlas anchor and the zone at its exact coordinates are one result.
    // Retain the anchor's place link and leave nearby settlements independent.
    const places = state.places;
    for (const { id, coords, nameEn, nameTr, nameAz } of state.zones) {
      const index = places.findIndex(
        place => place.type === 'investment-zone' && place.coords[0] === coords[0] && place.coords[1] === coords[1]
      );
      const anchor = places[index];
      const spot = { id: anchor?.id || id, type: 'investment-zone', zoneId: id, coords, nameEn, nameTr, nameAz, anchor };
      if (anchor) places[index] = spot;
      else places.push(spot);
    }
    const matches = [];
    for (const place of places) {
      const names = [place.nameEn, place.nameTr, place.nameAz];
      if (place.zoneId) names.push(place.zoneId, ...(searchAliases[place.zoneId] || []));
      if (place.anchor) names.push(place.anchor.nameEn, place.anchor.nameTr, place.anchor.nameAz);
      if (place.type === 'metro-station') {
        const name = place.nameAz || place.nameEn;
        names.push('metro ' + name, name + ' metro');
        if (name === 'İçərişəhər') names.push('Icherisheher', 'Icheri Sheher');
      }
      const keys = names.map(searchKey);
      let score = -1;
      if (keys.includes(needle)) score = 0;
      else if (keys.some(key => key.startsWith(needle))) score = 1;
      else if (keys.some(key => key.includes(needle))) score = 2;
      else if (searchKey(searchType(place)).includes(needle)) score = 3;
      if (score >= 0) matches.push({ place, score });
    }
    return matches
      .sort(
        (a, b) =>
          a.score - b.score ||
          Number(!!b.place.zoneId) - Number(!!a.place.zoneId) ||
          Number(b.place.type === 'metro-station') - Number(a.place.type === 'metro-station') ||
          searchName(a.place).localeCompare(searchName(b.place), state.lang)
      )
      .slice(0, 8)
      .map(match => match.place);
  }

  function closeSearch() {
    $('searchResults').hidden = true;
    $('searchResults').replaceChildren();
    $('placeSearch').setAttribute('aria-expanded', 'false');
    $('placeSearch').removeAttribute('aria-activedescendant');
    $('searchStatus').textContent = '';
  }

  function renderSearchResults(query) {
    closeSearch();
    if (!query.trim()) return;
    const results = $('searchResults');
    const matches = searchPlaces(query);
    results.hidden = false;
    $('placeSearch').setAttribute('aria-expanded', 'true');
    if (!matches.length) {
      const message = !state.ready
        ? $('mapStatus').dataset.status === 'error'
          ? tr().error
          : tr().loading
        : tr().searchEmpty;
      const empty = document.createElement('div');
      empty.className = 'search-result';
      empty.setAttribute('aria-hidden', 'true');
      empty.textContent = message;
      results.appendChild(empty);
      $('searchStatus').textContent = message;
      return;
    }
    $('searchStatus').textContent =
      (matches.length === 1 ? tr().oneResult : tr().manyResults).replace('__COUNT__', matches.length);
    matches.forEach((place, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.setAttribute('role', 'option');
      button.tabIndex = -1;
      button.id = 'place-option-' + index;
      button.setAttribute('aria-selected', 'false');
      button.innerHTML = `<span><strong>${escapeHtml(searchName(place))}</strong><small>${escapeHtml(searchType(place))}</small></span><small>${place.coords[1].toFixed(3)}, ${place.coords[0].toFixed(3)}</small>`;
      button.addEventListener('mousedown', event => event.preventDefault());
      button.addEventListener('click', () => {
        choosePlace(place);
      });
      results.appendChild(button);
    });
  }

  function handleSearchKey(event) {
    if (event.isComposing) return;
    const input = event.currentTarget;
    const results = $('searchResults');
    if (event.key === 'Tab') {
      closeSearch();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
      return;
    }
    const arrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (arrow && results.hidden) renderSearchResults(input.value);
    if (results.hidden || (!arrow && event.key !== 'Enter')) return;
    event.preventDefault();
    const options = Array.from(results.querySelectorAll('[role="option"]'));
    if (!options.length) return;
    const index = options.findIndex(option => option.getAttribute('aria-selected') === 'true');
    if (event.key === 'Enter') {
      (options[index] || options[0]).click();
      return;
    }
    const next = event.key === 'ArrowDown' ? (index + 1) % options.length : (index <= 0 ? options.length : index) - 1;
    options[index]?.setAttribute('aria-selected', 'false');
    options[next].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', options[next].id);
    options[next].scrollIntoView({ block: 'nearest' });
  }

  function choosePlace(place, focus = true) {
    // A deep link may finish loading after the visitor has started typing.
    const pendingQuery = !focus && !$('searchResults').hidden ? $('placeSearch').value : '';
    if (!pendingQuery) closeSearch();
    if (place.zoneId && !place.anchor) {
      selectZone(place.zoneId, false);
      $('placeSearch').value = searchName(place);
      if (focus) revealSelection();
      return;
    }
    place = place.anchor || place;
    selectPlace(place);
    $('placeSearch').value = pendingQuery || searchName(place);
    if (focus) revealSelection();
  }

  return { searchPlaces, choosePlace, searchName, closeSearch, handleSearchKey, renderSearchResults };
}
