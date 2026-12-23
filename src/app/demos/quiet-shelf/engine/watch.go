// Package quiet finds items that people can no longer buy, using only the sales of the store.
//
// When an app hides an item by mistake, nobody complains, because nobody sees it.
// The only sign is that the item stops selling. The hard part is to know when silence is strange.
package quiet

import "math"

// Hazard is how likely one item is to break during one sale of the store.
// It is about four broken items in an evening with 60 items and 1,800 sales.
const Hazard = 4.0 / (60 * 1800)

// Spread is how far tonight's demand for one item can be from the usual, on a log scale.
const Spread = 0.35

// tonight lists how much stronger or weaker than usual an item may sell, with the chance of each.
var tonight = func() (list [11]struct{ pace, chance float64 }) {
	sum := 0.0
	for i := range list {
		z := (float64(i) - 5) / 2
		list[i].pace = math.Exp(z*Spread - Spread*Spread/2)
		list[i].chance = math.Exp(-z * z / 2)
		sum += list[i].chance
	}
	for i := range list {
		list[i].chance /= sum
	}
	return list
}()

// shelf is all the engine remembers about one item, so one sale costs almost nothing.
type shelf struct {
	share float64 // the usual part of the store's sales
	sales float64 // sales tonight
	heard float64 // the clock time in which the item was for sale, up to the last sign of life
	last  float64 // the clock at the last sign of life
}

// Watch follows one store. Its clock does not count minutes. See Tick.
type Watch struct {
	clock   float64
	offset  uint64
	shelves []shelf
}

// New starts a watch. The shares are the usual sales of each item, on any scale.
func New(shares []float64) *Watch {
	sum := 0.0
	for _, s := range shares {
		sum += s
	}
	w := &Watch{shelves: make([]shelf, len(shares))}
	for i, s := range shares {
		w.shelves[i].share = s / sum
	}
	return w
}

// Tick moves the clock. With Tick(1) for every sale, time is counted in sales of the whole store.
// When the store is busy the clock runs fast, and when nobody orders it stands still.
func (w *Watch) Tick(by float64) { w.clock += by }

// Sold notes one sale. The offset is the place of the message in its stream.
// A queue may deliver a message twice, so an offset that was seen before is ignored.
func (w *Watch) Sold(offset uint64, item int) bool {
	if offset <= w.offset {
		return false
	}
	w.offset = offset
	s := &w.shelves[item]
	s.heard += w.clock - s.last
	s.last = w.clock
	s.sales++
	return true
}

// Fine notes that someone looked and the item is for sale.
// The silence was real, so the item is slower tonight than usual.
func (w *Watch) Fine(item int) {
	s := &w.shelves[item]
	s.heard += w.clock - s.last
	s.last = w.clock
}

// Fixed notes that the item was broken and is for sale again. The silence says nothing about its demand.
func (w *Watch) Fixed(item int) { w.shelves[item].last = w.clock }

// Silence is the number of sales this item would usually have had since its last sign of life.
func (w *Watch) Silence(item int) float64 {
	s := w.shelves[item]
	return (w.clock - s.last) * s.share
}

// Doubt is the chance, from 0 to 1, that people can no longer buy the item.
//
// It weighs two stories. In the first, the item is fine and nobody happened to want it.
// In the second, it broke at some moment in the silence. Both are added up over every pace
// that the item may have tonight.
func (w *Watch) Doubt(item int) float64 {
	s := w.shelves[item]
	quiet := w.clock - s.last
	if quiet <= 0 || s.share <= 0 {
		return 0
	}
	// The largest exponent is taken out first, so long evenings do not round to zero.
	top := math.Inf(-1)
	var logs [len(tonight)]float64
	for i, t := range tonight {
		logs[i] = math.Log(t.chance) + s.sales*math.Log(t.pace) - t.pace*s.share*s.heard
		top = math.Max(top, logs[i])
	}
	fine, broken := 0.0, 0.0
	for i, t := range tonight {
		weight, rate := math.Exp(logs[i]-top), t.pace*s.share
		none := math.Exp(-rate * quiet)
		fine += weight * none
		broken += weight * Hazard * (1 - none) / rate
	}
	return broken / (broken + fine)
}

// Loss is the part of the store's sales that is probably being lost on this item.
func (w *Watch) Loss(item int) float64 { return w.Doubt(item) * w.shelves[item].share }
