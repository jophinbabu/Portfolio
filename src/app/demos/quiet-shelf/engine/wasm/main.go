//go:build js && wasm

// The bridge between the page and the engine.
package main

import (
	"syscall/js"

	quiet "quietshelf"
)

func floats(v js.Value) []float64 {
	out := make([]float64, v.Length())
	for i := range out {
		out[i] = v.Index(i).Float()
	}
	return out
}

func main() {
	var evening *quiet.Evening
	js.Global().Set("quietShelf", js.ValueOf(map[string]any{
		// start(seed, kind, method, shares)
		"start": js.FuncOf(func(_ js.Value, a []js.Value) any {
			evening = quiet.Start(uint64(a[0].Int()), quiet.Kind(a[1].Int()), quiet.Method(a[2].Int()), floats(a[3]))
			return nil
		}),
		// run(minute) gives the sales since the last call and the state of every item
		"run": js.FuncOf(func(_ js.Value, a []js.Value) any {
			wants := evening.Run(a[0].Float())
			sales := make([]any, 0, len(wants)*2)
			for _, w := range wants {
				sales = append(sales, w.Item, w.Lost)
			}
			doubt, silence := make([]any, len(evening.Broken)), make([]any, len(evening.Broken))
			for i := range doubt {
				doubt[i], silence[i] = evening.Watch.Doubt(i), evening.Watch.Silence(i)
			}
			looks := make([]any, 0, len(evening.Looks)*3)
			for _, l := range evening.Looks {
				looks = append(looks, l.Item, l.Till, l.Broken)
			}
			var looking any
			if l := evening.Looking(); l != nil {
				looking = map[string]any{"item": l.Item, "from": l.From, "till": l.Till}
			}
			return js.ValueOf(map[string]any{"now": evening.Now, "sold": evening.Sold, "lost": evening.Lost, "sales": sales, "doubt": doubt, "silence": silence, "looks": looks, "looking": looking})
		}),
		"pick": js.FuncOf(func(_ js.Value, a []js.Value) any { return evening.Pick(a[0].Int()) }),
		// play(seed, kind, method, shares) plays a whole evening and gives orders lost, items found and needless looks
		"play": js.FuncOf(func(_ js.Value, a []js.Value) any {
			e := quiet.Start(uint64(a[0].Int()), quiet.Kind(a[1].Int()), quiet.Method(a[2].Int()), floats(a[3]))
			e.Run(quiet.Minutes)
			return []any{e.Lost, len(e.Looks) - e.Needless(), e.Needless()}
		}),
		"clocks": js.FuncOf(func(_ js.Value, a []js.Value) any {
			forecast, real := quiet.Clocks(quiet.Kind(a[0].Int()))
			f, r := make([]any, len(forecast)), make([]any, len(real))
			for i := range f {
				f[i], r[i] = forecast[i], real[i]
			}
			return []any{f, r}
		}),
		// spin(times) handles that many sales, to measure the speed
		"spin": js.FuncOf(func(_ js.Value, a []js.Value) any {
			w := quiet.New([]float64{5, 4, 3, 2, 1, 1, 1, 1})
			for i, n := 1, a[0].Int(); i <= n; i++ {
				w.Tick(1)
				w.Sold(uint64(i), i&7)
			}
			return w.Doubt(0)
		}),
	}))
	select {}
}
