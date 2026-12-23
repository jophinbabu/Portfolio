package quiet

import (
	"math"
	"testing"
)

// A few items sell a lot and many sell a little, as in a real store.
func shares(n int) []float64 {
	out := make([]float64, n)
	for i := range out {
		out[i] = 1 / math.Pow(float64(i)+4, 0.8)
	}
	return out
}

// others sells items in turn, but never the first one.
func others(w *Watch, from uint64, sales int) uint64 {
	for i := 0; i < sales; i++ {
		from++
		w.Tick(1)
		w.Sold(from, 1+i%(len(w.shelves)-1))
	}
	return from
}

func TestDoubtOnlyGrowsWhileTheStoreSells(t *testing.T) {
	w := New(shares(60))
	at := others(w, 0, 40)
	before := w.Doubt(0)
	if again := w.Doubt(0); again != before {
		t.Errorf("asking twice changed the doubt from %v to %v", before, again)
	}
	last := before
	for i := 0; i < 8; i++ {
		at = others(w, at, 40)
		if now := w.Doubt(0); now <= last {
			t.Errorf("the doubt went from %v to %v while the store kept selling", last, now)
		} else {
			last = now
		}
	}
	if last < 0.95 {
		t.Errorf("after 360 sales without the best seller the doubt is only %v", last)
	}
}

func TestOneSaleEndsTheDoubt(t *testing.T) {
	w := New(shares(60))
	at := others(w, 0, 360)
	w.Tick(1)
	w.Sold(at+1, 0)
	if d := w.Doubt(0); d != 0 {
		t.Errorf("the item just sold and the doubt is %v", d)
	}
}

func TestSlowItemsAreNotSuspicious(t *testing.T) {
	w := New([]float64{0.001, 0.333, 0.333, 0.333})
	others(w, 0, 300)
	if d := w.Doubt(0); d > 0.05 {
		t.Errorf("an item that sells once in 1,000 sales has a doubt of %v after 300", d)
	}
}

func TestAMessageThatComesTwiceCountsOnce(t *testing.T) {
	once, twice := New(shares(60)), New(shares(60))
	for i := uint64(1); i <= 200; i++ {
		once.Tick(1)
		twice.Tick(1)
		once.Sold(i, int(i%60))
		if !twice.Sold(i, int(i%60)) {
			t.Fatalf("message %d was refused the first time", i)
		}
		if twice.Sold(i, int(i%60)) || twice.Sold(i/2, 3) {
			t.Fatalf("message %d counted again", i)
		}
	}
	for i := range once.shelves {
		if once.shelves[i] != twice.shelves[i] {
			t.Errorf("item %d differs: %+v and %+v", i, once.shelves[i], twice.shelves[i])
		}
	}
}

func TestALookThatFindsNothingTeachesPatience(t *testing.T) {
	fine, fixed := New(shares(60)), New(shares(60))
	at := others(fine, 0, 200)
	others(fixed, 0, 200)
	fine.Fine(0)
	fixed.Fixed(0)
	others(fine, at, 160)
	others(fixed, at, 160)
	if fine.Doubt(0) >= fixed.Doubt(0) {
		t.Errorf("after a look that found nothing the doubt is %v, after a repair it is %v", fine.Doubt(0), fixed.Doubt(0))
	}
}

// When the engine says 80%, about 80% of those items must really be broken.
func TestTheDoubtCanBeTrusted(t *testing.T) {
	var said, broken, count [10]float64
	for seed := uint64(1); seed <= 400; seed++ {
		e := Start(seed, Kind(seed%3), Nobody, shares(60))
		for m := 30.0; m < Minutes; m += 40 {
			e.Run(m)
			for i := range e.Broken {
				d := e.Watch.Doubt(i)
				b := int(d * 9.9999)
				said[b] += d
				count[b]++
				if e.Broken[i] {
					broken[b]++
				}
			}
		}
	}
	for b := range count {
		s, r := said[b]/count[b], broken[b]/count[b]
		t.Logf("said %.0f%%, was %.0f%% (%.0f times)", 100*s, 100*r, count[b])
		if math.Abs(s-r) > 0.09 {
			t.Errorf("the engine said %.0f%% and %.0f%% were broken", 100*s, 100*r)
		}
	}
}

type totals struct{ lost, needless, found float64 }

func many(kind Kind, method Method) (sum totals) {
	const n = 300
	for seed := uint64(1); seed <= n; seed++ {
		e := Start(seed, kind, method, shares(60))
		e.Run(Minutes)
		sum.lost += float64(e.Lost) / n
		sum.needless += float64(e.Needless()) / n
		sum.found += float64(len(e.Looks)-e.Needless()) / n
	}
	return sum
}

func TestCountingSalesIsNeverMuchWorseAndOftenBetter(t *testing.T) {
	for kind, name := range []string{"usual", "Ramadan", "rain"} {
		store, minute, hours, nobody := many(Kind(kind), StoreClock), many(Kind(kind), MinuteClock), many(Kind(kind), TwoHours), many(Kind(kind), Nobody)
		t.Logf("%s: store clock %+.1f, minute clock %+.1f, two hours %+.1f, nobody %+.1f", name, store, minute, hours, nobody)
		if store.lost > 0.55*nobody.lost {
			t.Errorf("%s: %v orders lost, and %v when nobody looks", name, store.lost, nobody.lost)
		}
		if store.lost > hours.lost || store.needless > hours.needless {
			t.Errorf("%s: the two hour rule did better", name)
		}
		if store.lost > minute.lost*1.08 || store.needless > minute.needless*1.1 {
			t.Errorf("%s: the minute clock did better", name)
		}
	}
	if store, minute := many(Ramadan, StoreClock), many(Ramadan, MinuteClock); store.needless*4 > minute.needless {
		t.Errorf("Ramadan: %v needless looks against %v", store.needless, minute.needless)
	}
}

func TestTheSizeOfTheStepsChangesNothing(t *testing.T) {
	for kind := Usual; kind <= Rain; kind++ {
		for method := StoreClock; method <= TwoHours; method++ {
			for seed := uint64(1); seed <= 20; seed++ {
				a, b := Start(seed, kind, method, shares(60)), Start(seed, kind, method, shares(60))
				a.Run(Minutes)
				for m := 0.0; m <= Minutes+1; m += 0.7 {
					b.Run(m)
				}
				if a.Lost != b.Lost || a.Sold != b.Sold || len(a.Looks) != len(b.Looks) || a.Needless() != b.Needless() {
					t.Errorf("kind %d, method %d, seed %d. In one go: %d lost, %d looks. In small steps: %d lost, %d looks", kind, method, seed, a.Lost, len(a.Looks), b.Lost, len(b.Looks))
				}
			}
		}
	}
}

func BenchmarkSale(b *testing.B) {
	w := New(shares(60))
	for i := 0; i < b.N; i++ {
		w.Tick(1)
		w.Sold(uint64(i+1), i%60)
	}
}
