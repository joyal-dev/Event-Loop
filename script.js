// ==================== CONFIG ====================
const DEFAULT_ICS_URLS = [
    // Public Python events calendar (includes many Indian PyCon, PyDelhi, etc. events)
    "https://calendar.google.com/calendar/ical/j7gov1cmnqr9tvg14k621j7t5c@group.calendar.google.com/public/basic.ics"
    // Add more public ICS URLs here (GDG, FOSS United, AWS User Groups, etc.)
];

const PAGE_SIZE = 15;

function buildSampleEvents() {
    const now = new Date();
    const topics = [
        "AI Agents",
        "Cloud & DevOps",
        "Frontend Night",
        "Product Meetup",
        "Security Workshop",
        "Data Engineering",
        "Open Source Jam",
        "Mobile Dev",
        "Startup Pitch",
        "Rust / Go Hangout"
    ];
    const cities = [
        { name: "Bangalore", region: "Karnataka" },
        { name: "Hyderabad", region: "Telangana" },
        { name: "Mumbai", region: "Maharashtra" },
        { name: "Delhi NCR", region: "Delhi" },
        { name: "Pune", region: "Maharashtra" },
        { name: "Chennai", region: "Tamil Nadu" },
        { name: "Kochi", region: "Kerala" },
        { name: "Remote", region: "" }
    ];

    const events = [];
    for (let i = 0; i < 60; i++) {
        const city = cities[i % cities.length];
        const topic = topics[i % topics.length];
        const start = new Date(now.getTime() + (3 + i * 2) * 86400000);
        start.setHours(18, 30, 0, 0);
        const end = new Date(start.getTime() + 2 * 3600000);

        events.push({
            uid: `sample-${i + 1}`,
            summary: `${topic} - ${city.name}`,
            dtstart: start.toISOString(),
            dtend: end.toISOString(),
            location: city.name === "Remote" ? "Online" : `${city.name}${city.region ? `, ${city.region}` : ""}`,
            description: `Community session on ${topic}. Talks, Q&A, and networking.`,
            url: "#"
        });
    }

    return events;
}

// ==================== STATE ====================
let allEvents = [];
let currentView = 'list'; // 'list' or 'calendar'
let lastFilteredEvents = [];
let calendarMonthAnchor = null; // first day of the visible month in calendar view
let visibleCount = PAGE_SIZE;

function monthStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function setViewToggleLabel() {
    const label = document.getElementById('viewLabel');
    if (!label) return;
    label.textContent = currentView === 'list' ? 'Calendar' : 'List';
}

function updateResultsMeta(total) {
    const el = document.getElementById('resultsMeta');
    if (!el) return;

    if (total === 0) {
        el.textContent = '0 events';
        return;
    }

    if (currentView === 'list') {
        const shown = Math.min(visibleCount, total);
        el.textContent = `Showing ${shown} of ${total} events`;
    } else {
        el.textContent = `${total} events (calendar view)`;
    }
}

// ==================== TAILWIND INIT ====================
function initTailwind() {
    tailwind.config = {
        content: [],
        theme: { extend: {} }
    };
}

// ==================== ICS PARSER ====================
async function fetchICS(url) {
    try {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) throw new Error('Failed to fetch');
        const text = await res.text();
        const jcal = ICAL.parse(text);
        const comp = new ICAL.Component(jcal);
        const vevents = comp.getAllSubcomponents('vevent');
        
        return vevents.map(ve => {
            const event = new ICAL.Event(ve);
            return {
                uid: event.uid,
                summary: event.summary || 'Untitled Event',
                dtstart: event.startDate.toJSDate().toISOString(),
                dtend: event.endDate ? event.endDate.toJSDate().toISOString() : null,
                location: event.location || '',
                description: event.description || '',
                url: event.url || ''
            };
        });
    } catch (e) {
        console.warn(`Failed to load ${url}`, e);
        return [];
    }
}

// ==================== RENDER ====================
function renderEvents(eventsToShow) {
    const container = document.getElementById('listView');
    container.innerHTML = '';
    if (eventsToShow.length === 0) return;

    const toRender = eventsToShow.slice(0, visibleCount);
    toRender.forEach(event => {
        const start = new Date(event.dtstart);
        const locationText = event.location || 'Online / TBD';
        const card = document.createElement('div');
        card.className = "event-card bg-gray-900/60 border border-gray-800/70 rounded-3xl p-5 sm:p-6 flex gap-5 hover:bg-gray-900/80 hover:border-emerald-500/30 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/30";
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        card.innerHTML = `
            <div class="text-center w-[72px]">
                <div class="text-[11px] uppercase tracking-widest text-emerald-300 font-semibold">${start.toLocaleString('default', { month: 'short' })}</div>
                <div class="text-3xl font-semibold text-gray-100 leading-tight">${start.getDate()}</div>
                <div class="text-[11px] text-gray-400">${start.toLocaleString('default', { weekday: 'short' })}</div>
            </div>
            <div class="flex-1">
                <h3 class="font-semibold text-base sm:text-lg leading-snug text-gray-100">${event.summary}</h3>
                <p data-role="location" class="text-gray-300 text-sm flex items-center gap-2 mt-1">
                    <span>📍</span> ${event.location || 'Online / TBD'}
                </p>
                <p class="text-gray-400 text-sm mt-2 clamp-2">${event.description || 'No description available.'}</p>
                <div class="mt-4 flex gap-2">
                    ${event.location.includes('Bangalore') ? `<span class="tag bg-orange-500/10 text-orange-400 px-3 py-1 rounded-3xl text-[10px]">Bangalore</span>` : ''}
                    ${event.location.includes('Kochi') || event.location.includes('Kerala') ? `<span class="tag bg-blue-500/10 text-blue-400 px-3 py-1 rounded-3xl text-[10px]">Kerala</span>` : ''}
                    <button type="button" onclick="event.stopImmediatePropagation(); addToCalendar('${event.summary}', '${event.dtstart}')"
                            class="tag bg-gray-900 border border-gray-800 hover:bg-gray-800 px-3 py-1 rounded-3xl text-[10px] cursor-pointer">Download ICS</button>
                </div>
            </div>
        `;

        const loc = card.querySelector('[data-role="location"]');
        if (loc) {
            loc.innerHTML = '';
            const label = document.createElement('span');
            label.className = 'text-gray-500';
            label.textContent = 'Location';
            const value = document.createElement('span');
            value.className = 'truncate';
            value.textContent = locationText;
            loc.append(label, value);
        }
        card.onclick = () => showModal(event);
        container.appendChild(card);
    });

    const loadMoreWrap = document.getElementById('loadMoreWrap');
    if (loadMoreWrap) {
        const shouldShow = currentView === 'list' && eventsToShow.length > visibleCount;
        loadMoreWrap.classList.toggle('hidden', !shouldShow);
    }

    updateResultsMeta(eventsToShow.length);
}

function renderCalendar(eventsToShow) {
    // Simple 7-column monthly grid
    const grid = document.getElementById('calendarGrid');

    if (!calendarMonthAnchor) {
        if (eventsToShow.length) {
            const earliest = eventsToShow
                .map(e => new Date(e.dtstart))
                .sort((a, b) => a - b)[0];
            calendarMonthAnchor = monthStart(earliest);
        } else {
            calendarMonthAnchor = monthStart(new Date());
        }
    }

    const base = calendarMonthAnchor;
    const monthLabel = document.getElementById('calendarMonthLabel');
    if (monthLabel) {
        monthLabel.textContent = base.toLocaleString('default', { month: 'long', year: 'numeric' });
    }

    grid.innerHTML = `
        <div class="col-span-7 bg-gray-950 py-3 px-6 text-xs font-medium grid grid-cols-7 text-center">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
        </div>
    `;

    const firstDay = new Date(base.getFullYear(), base.getMonth(), 1).getDay();
    const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();

    // Empty slots
    for (let i = 0; i < firstDay; i++) {
        const empty = document.createElement('div');
        empty.className = "h-24 bg-gray-900/60 border border-gray-800/70";
        grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const cell = document.createElement('div');
        cell.className = "h-28 bg-gray-900/60 border border-gray-800/70 p-2 flex flex-col relative overflow-hidden";
        
        const dayEvents = eventsToShow.filter(e => {
            const d = new Date(e.dtstart);
            return (
                d.getDate() === day &&
                d.getMonth() === base.getMonth() &&
                d.getFullYear() === base.getFullYear()
            );
        });

        const dayLabel = document.createElement('div');
        dayLabel.className = "text-right text-sm font-medium";
        dayLabel.textContent = String(day);
        cell.appendChild(dayLabel);

        if (dayEvents.length) {
            const list = document.createElement('div');
            list.className = "mt-1 space-y-1";

            const sorted = [...dayEvents].sort((a, b) => new Date(a.dtstart) - new Date(b.dtstart));
            const toShow = sorted.slice(0, 2);
            toShow.forEach(ev => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = "w-full text-left text-[10px] leading-snug bg-gray-800/70 hover:bg-gray-800 px-2 py-1 rounded-lg truncate text-emerald-200";
                btn.textContent = ev.summary || 'Untitled Event';
                btn.onclick = (e) => {
                    e.stopPropagation();
                    showModal(ev);
                };
                list.appendChild(btn);
            });

            if (sorted.length > toShow.length) {
                const more = document.createElement('div');
                more.className = "text-[10px] text-gray-400 px-1";
                more.textContent = `+${sorted.length - toShow.length} more`;
                list.appendChild(more);
            }

            cell.appendChild(list);
        }

        grid.appendChild(cell);
    }

    updateResultsMeta(eventsToShow.length);
}

// ==================== MODAL ====================
function showModal(event) {
    const modal = document.getElementById('modal');
    const content = document.getElementById('modalContent');
    const start = new Date(event.dtstart);
    
    content.innerHTML = `
        <div class="flex justify-between items-start">
            <div>
                <div class="flex items-center gap-2 text-emerald-400 text-sm">
                    ${start.toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </div>
                <h2 class="text-3xl font-semibold mt-1">${event.summary}</h2>
                <p class="text-gray-400 mt-1">${event.location || 'Remote'}</p>
            </div>
            <button onclick="hideModal()" class="text-4xl leading-none text-gray-400 hover:text-white">×</button>
        </div>
        <p class="mt-8 text-gray-300">${event.description || 'No further details provided in the ICS feed.'}</p>
        ${event.url ? `<a href="${event.url}" target="_blank" class="mt-8 inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300">Visit event page →</a>` : ''}
        <div class="mt-10 flex gap-3">
            <button onclick="addToCalendar('${event.summary}', '${event.dtstart}'); hideModal()" 
                    class="flex-1 bg-emerald-600 hover:bg-emerald-500 py-4 rounded-2xl text-white font-medium">Add to my calendar</button>
            <button onclick="hideModal()" class="flex-1 border border-gray-700 hover:bg-gray-800 py-4 rounded-2xl">Close</button>
        </div>
    `;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function hideModal() {
    const modal = document.getElementById('modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

// ==================== ADD TO CALENDAR ====================
function addToCalendar(title, start) {
    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
SUMMARY:${title}
DTSTART:${new Date(start).toISOString().replace(/[-:]/g, '').split('.')[0]}Z
END:VEVENT
END:VCALENDAR`;
    const blob = new Blob([icsContent], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'event-loop-event.ics';
    a.click();
    URL.revokeObjectURL(url);
    alert('ICS file downloaded - open it with Google Calendar / Outlook.');
}

// ==================== FILTERS ====================
function filterEvents() {
    const searchTerm = document.getElementById('search').value.toLowerCase().trim();
    const dateFilter = document.getElementById('dateFilter').value;
    const selectedTags = Array.from(document.querySelectorAll('#cityTags button.ring-2')).map((b) =>
        (b.dataset.value || b.textContent || '').toLowerCase().trim()
    );
    
    let filtered = allEvents.filter(ev => {
        const matchesSearch = !searchTerm || 
            ev.summary.toLowerCase().includes(searchTerm) ||
            (ev.location && ev.location.toLowerCase().includes(searchTerm)) ||
            (ev.description && ev.description.toLowerCase().includes(searchTerm));
        
        if (!matchesSearch) return false;
        
        // Date filter
        const eventDate = new Date(ev.dtstart);
        const now = new Date();
        const matchesDate =
            dateFilter === '30' ? eventDate <= new Date(now.getTime() + 30 * 86400000) :
            dateFilter === '90' ? eventDate <= new Date(now.getTime() + 90 * 86400000) :
            true;
        if (!matchesDate) return false;

        // City / format tags (OR within selected tags)
        if (selectedTags.length) {
            const location = (ev.location || '').toLowerCase();
            const matchesAnyTag = selectedTags.some(tag => {
                if (tag === 'remote' || tag.includes('online')) return !location || location.includes('online') || location.includes('remote');
                if (tag.includes('delhi')) return location.includes('delhi') || location.includes('gurgaon') || location.includes('noida');
                if (tag.includes('kochi') || tag.includes('kerala')) return location.includes('kochi') || location.includes('kerala');
                return location.includes(tag);
            });
            if (!matchesAnyTag) return false;
        }

        return true;
    });

    filtered.sort((a, b) => new Date(a.dtstart) - new Date(b.dtstart));
    lastFilteredEvents = filtered;
    visibleCount = PAGE_SIZE;
    document.getElementById('emptyState').classList.toggle('hidden', filtered.length !== 0);
    updateResultsMeta(filtered.length);

    const loadMoreWrap = document.getElementById('loadMoreWrap');
    if (loadMoreWrap) loadMoreWrap.classList.toggle('hidden', currentView !== 'list' || filtered.length <= visibleCount);

    if (currentView === 'list') renderEvents(filtered);
    else renderCalendar(filtered);
}

function toggleTag(btn) {
    const isActive = !btn.classList.contains('ring-2');
    btn.classList.toggle('ring-2', isActive);
    btn.classList.toggle('ring-emerald-400', isActive);
    btn.classList.toggle('bg-emerald-500/10', isActive);
    btn.classList.toggle('border-emerald-500/30', isActive);
    btn.classList.toggle('text-emerald-200', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    filterEvents();
}

function resetFilters() {
    const search = document.getElementById('search');
    if (search) search.value = '';

    const clearBtn = document.getElementById('clearSearch');
    if (clearBtn) clearBtn.classList.add('hidden');

    const date = document.getElementById('dateFilter');
    if (date) date.value = 'all';

    document.querySelectorAll('#cityTags button').forEach(btn => {
        btn.classList.remove('ring-2', 'ring-emerald-400', 'bg-emerald-500/10', 'border-emerald-500/30', 'text-emerald-200');
        btn.setAttribute('aria-pressed', 'false');
    });

    filterEvents();
}

// ==================== VIEW TOGGLE ====================
function toggleView() {
    currentView = currentView === 'list' ? 'calendar' : 'list';
    setViewToggleLabel();
    document.getElementById('listView').classList.toggle('hidden', currentView !== 'list');
    document.getElementById('calendarView').classList.toggle('hidden', currentView !== 'calendar');

    if (currentView === 'calendar') calendarMonthAnchor = null;
    filterEvents();
}

function changeCalendarMonth(offset) {
    if (!calendarMonthAnchor) calendarMonthAnchor = monthStart(new Date());
    calendarMonthAnchor = new Date(calendarMonthAnchor.getFullYear(), calendarMonthAnchor.getMonth() + offset, 1);
    renderCalendar(lastFilteredEvents);
}

// ==================== MAIN LOAD ====================
async function loadAllEvents() {
    let events = buildSampleEvents();
    
    // Load default ICS feeds
    for (const url of DEFAULT_ICS_URLS) {
        const fetched = await fetchICS(url);
        events = [...events, ...fetched];
    }
    
    // Remove duplicates by UID
    const unique = new Map();
    events.forEach(e => unique.set(e.uid, e));
    allEvents = Array.from(unique.values())
        .filter(e => new Date(e.dtstart) > new Date()); // only future events
    
    // Render
    filterEvents();
    
    // Populate city tags (demo)
    document.getElementById('cityTags').innerHTML = `
        <button data-value="bangalore" onclick="toggleTag(this)" aria-pressed="false" class="px-3 py-2 rounded-full text-xs border border-gray-800 bg-gray-950/40 hover:bg-gray-800/60 text-gray-200">Bangalore</button>
        <button data-value="delhi" onclick="toggleTag(this)" aria-pressed="false" class="px-3 py-2 rounded-full text-xs border border-gray-800 bg-gray-950/40 hover:bg-gray-800/60 text-gray-200">Delhi NCR</button>
        <button data-value="mumbai" onclick="toggleTag(this)" aria-pressed="false" class="px-3 py-2 rounded-full text-xs border border-gray-800 bg-gray-950/40 hover:bg-gray-800/60 text-gray-200">Mumbai</button>
        <button data-value="hyderabad" onclick="toggleTag(this)" aria-pressed="false" class="px-3 py-2 rounded-full text-xs border border-gray-800 bg-gray-950/40 hover:bg-gray-800/60 text-gray-200">Hyderabad</button>
        <button data-value="kochi" onclick="toggleTag(this)" aria-pressed="false" class="px-3 py-2 rounded-full text-xs border border-gray-800 bg-gray-950/40 hover:bg-gray-800/60 text-gray-200">Kochi - Kerala</button>
        <button data-value="remote" onclick="toggleTag(this)" aria-pressed="false" class="px-3 py-2 rounded-full text-xs border border-gray-800 bg-gray-950/40 hover:bg-gray-800/60 text-gray-200">Remote / Online</button>
    `;
}

// ==================== START APP ====================
window.onload = () => {
    initTailwind();
    loadAllEvents();
    setViewToggleLabel();
    
    // Live search + clear button
    const search = document.getElementById('search');
    const clearBtn = document.getElementById('clearSearch');
    const syncClear = () => {
        if (!search || !clearBtn) return;
        clearBtn.classList.toggle('hidden', search.value.trim().length === 0);
    };
    if (search) {
        search.addEventListener('input', () => {
            syncClear();
            filterEvents();
        });
    }
    if (clearBtn && search) {
        clearBtn.addEventListener('click', () => {
            search.value = '';
            syncClear();
            filterEvents();
            search.focus();
        });
    }
    syncClear();

    const loadMoreBtn = document.getElementById('loadMoreBtn');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', () => {
            visibleCount += PAGE_SIZE;
            renderEvents(lastFilteredEvents);
        });
    }
};
