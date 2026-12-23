package quiet

import "math"

// Kind is the sort of evening that is played.
type Kind int

const (
	Usual Kind = iota
	Ramadan
	Rain
)

// Method is the way of choosing which item to look at.
type Method int

const (
	StoreClock  Method = iota // silence is counted in sales of the store
	MinuteClock               // the same sums, but silence is counted with the usual sales for that hour
	TwoHours                  // look at anything without a sale for two hours
	ByHand                    // a person picks
	Nobody                    // nobody looks
)

// The evening runs from 18:00 to midnight. One person looks at one item at a time.
const (
	Minutes   = 360
	LookTakes = 10
	Busy      = 1800.0
)

// Alarm is the doubt at which someone goes to look.
const Alarm = 0.8

// Usually is the number of sales that the forecast expects in this minute.
func Usually(minute int) float64 { return hill(float64(minute)) * Busy / usualSum }

func hill(m float64) float64 {
	bump := func(at, wide float64) float64 { d := (m - at) / wide; return math.Exp(-d * d / 2) }
	return 0.55 + 0.75*bump(105, 50) + 0.45*bump(225, 45)
}

var usualSum = func() (sum float64) {
	for m := 0; m < Minutes; m++ {
		sum += hill(float64(m))
	}
	return sum
}()

// really is what happens on this kind of evening. The watch is never told about it.
func really(k Kind, m float64) float64 {
	h := hill(m)
	switch k {
	case Ramadan:
		// Orders come in before sunset, stop while people break the fast, and return late.
		switch {
		case m < 12:
			return 1.5
		case m < 24:
			return 1.5 * (24 - m) / 12
		case m < 62:
			return 0.02
		case m < 120:
			return 0.02 + 1.1*(m-62)/58
		}
		return 1.12 + 0.3*math.Sin((m-120)/240*math.Pi)
	case Rain:
		// It starts to rain at 20:00 and the store gets twice as many orders for 90 minutes.
		if m >= 120 && m < 210 {
			return h * 2
		}
		return h * 0.8
	}
	return h
}

// Clocks gives the sales that the forecast expects and the sales that really come, added up every five minutes.
func Clocks(k Kind) (forecast, real []float64) {
	f, r := 0.0, 0.0
	for m := 0; m <= Minutes; m++ {
		if m%5 == 0 {
			forecast, real = append(forecast, f), append(real, r)
		}
		if m < Minutes {
			f += Usually(m)
			r += really(k, float64(m)) * Busy / usualSum
		}
	}
	return forecast, real
}

// Sale is one thing a customer wanted. Lost means that the app did not offer it.
type Sale struct {
	Minute float64
	Item   int
	Lost   bool
}

// Look is one visit to an item. Broken is what was found.
type Look struct {
	Item       int
	From, Till float64
	Broken     bool
}

// Evening is one run of the store.
type Evening struct {
	Watch   *Watch
	Now     float64
	Lost    int
	Sold    int
	Looks   []Look
	Broken  []bool
	method  Method
	wants   []Sale
	next    int
	breaks  []int // the place in the list of wants at which an item breaks
	looking *Look
	minute  int       // whole minutes that have passed
	heard   []float64 // the minute of the last sale or look, for the two hour rule
}

type dice uint64

func (d *dice) roll() float64 {
	*d += 0x9e3779b97f4a7c15
	z := uint64(*d)
	z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9
	z = (z ^ (z >> 27)) * 0x94d049bb133111eb
	return float64((z^(z>>31))>>11) / (1 << 53)
}
func (d *dice) bell() float64 {
	return math.Sqrt(-2*math.Log(1-d.roll())) * math.Cos(2*math.Pi*d.roll())
}

// Start makes an evening. The same seed always gives the same customers and the same broken items.
func Start(seed uint64, kind Kind, method Method, shares []float64) *Evening {
	d := dice(seed * 7919)
	n := len(shares)
	e := &Evening{Watch: New(shares), method: method, Broken: make([]bool, n), breaks: make([]int, n), heard: make([]float64, n)}
	mass := make([]float64, n)
	sum := 0.0
	for i, s := range shares {
		sum += s * math.Exp(d.bell()*Spread-Spread*Spread/2)
		mass[i] = sum
	}
	for m := 0; m < Minutes; m++ {
		for at := -math.Log(1 - d.roll()); ; at += -math.Log(1 - d.roll()) {
			rate := really(kind, float64(m)) * Busy / usualSum
			if at >= rate {
				break
			}
			pick, item := d.roll()*sum, 0
			for mass[item] < pick {
				item++
			}
			e.wants = append(e.wants, Sale{Minute: float64(m) + at/rate, Item: item})
		}
	}
	for i := range e.breaks {
		e.breaks[i] = int(-math.Log(1-d.roll()) / Hazard)
	}
	return e
}

// Pick sends the person to an item. It does nothing while they are busy.
func (e *Evening) Pick(item int) bool {
	if e.looking != nil || e.Now >= Minutes {
		return false
	}
	e.looking = &Look{Item: item, From: e.Now, Till: e.Now + LookTakes}
	return true
}

// Looking is the visit that is going on now, or nil.
func (e *Evening) Looking() *Look { return e.looking }

// Run plays the evening up to a minute and returns what the customers wanted.
// It goes from one event to the next, so the size of the steps does not change the evening.
func (e *Evening) Run(until float64) []Sale {
	from := e.next
	until = math.Min(until, Minutes)
	for {
		minute, sale, look := float64(e.minute+1), math.Inf(1), math.Inf(1)
		if e.next < len(e.wants) {
			sale = e.wants[e.next].Minute
		}
		if e.looking != nil {
			look = e.looking.Till
		}
		at := math.Min(sale, math.Min(look, minute))
		if at > until {
			e.Now = math.Max(e.Now, until)
			return e.wants[from:e.next]
		}
		e.Now = at
		switch at {
		case look:
			e.finish()
			e.choose()
		case sale:
			e.sell()
		default:
			// The list is read once a minute, as on a screen.
			if e.method == MinuteClock {
				e.Watch.Tick(Usually(e.minute))
			}
			e.minute++
			e.choose()
		}
	}
}

func (e *Evening) sell() {
	w := &e.wants[e.next]
	for i, at := range e.breaks {
		if at == e.next {
			e.Broken[i] = true
		}
	}
	e.next++
	if e.Broken[w.Item] {
		w.Lost = true
		e.Lost++
		return
	}
	e.Sold++
	if e.method != MinuteClock {
		e.Watch.Tick(1)
	}
	e.Watch.Sold(uint64(e.next), w.Item)
	e.heard[w.Item] = w.Minute
}

func (e *Evening) finish() {
	l := e.looking
	e.looking = nil
	l.Broken = e.Broken[l.Item]
	if l.Broken {
		e.Broken[l.Item] = false
		e.Watch.Fixed(l.Item)
	} else {
		e.Watch.Fine(l.Item)
	}
	e.heard[l.Item] = e.Now
	e.Looks = append(e.Looks, *l)
}

func (e *Evening) choose() {
	if e.looking != nil || e.Now >= Minutes {
		return
	}
	best, most := -1, 0.0
	for i := range e.Broken {
		score := 0.0
		switch e.method {
		case StoreClock, MinuteClock:
			// Doubt cannot reach the alarm before an item has missed a few sales, so most items are skipped cheaply.
			if e.Watch.Silence(i) > 1.5 && e.Watch.Doubt(i) >= Alarm {
				score = e.Watch.Loss(i)
			}
		case TwoHours:
			if quiet := e.Now - e.heard[i]; quiet >= 120 {
				score = quiet
			}
		}
		if score > most {
			best, most = i, score
		}
	}
	if best >= 0 {
		e.Pick(best)
	}
}

// Needless is the number of looks at an item that was fine.
func (e *Evening) Needless() (n int) {
	for _, l := range e.Looks {
		if !l.Broken {
			n++
		}
	}
	return n
}
