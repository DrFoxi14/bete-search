                std::vector<std::pair<std::size_t, TickCandidate>> base;
                for (std::size_t ci = 0; ci < events[k].candidates.size(); ++ci) {
                    const auto& c = events[k].candidates[ci];
                    const auto& h = c.value.hypothesis;
                    if (!c.value.duration.is_zero() &&
                        (h == "direct" || h == "unclaimed_rest" || h == "alt")) {
                        base.emplace_back(ci, c);
                        if (base.size() == 2) break;
                    }
                }
                if (base.empty()) {
                    partials.clear();
                    break;
                }
                std::vector<PartialTuplet> next;
                for (const auto& partial : partials) {
                    for (const auto& choice : base) {
                        PartialTuplet p = partial;
                        p.nominal_ticks += choice.second.ticks;
                        p.log_score += std::log(choice.second.value.confidence);
                        p.choices.push_back({k, choice.first, choice.second.ticks, choice.second.value});
                        next.push_back(std::move(p));
                    }
                }
                if (next.size() > 32) {
                    std::stable_sort(next.begin(), next.end(), [](const auto& a, const auto& b) {
                        return a.log_score > b.log_score;
                    });
                    next.resize(32);
                }
                partials = std::move(next);
            }

            std::vector<std::pair<int, int>> candidate_ratios;
            if (explicit_ratio) {
                candidate_ratios.emplace_back(events[i].value.tuplet->actual,
                                               events[i].value.tuplet->normal);
            } else {
                candidate_ratios = ratios;
            }
            for (const auto& [actual, normal] : candidate_ratios) {
                if (actual <= 0 || normal <= 0) continue;
                if (!explicit_ratio && span > static_cast<std::size_t>(actual)) continue;
                if (!explicit_ratio && span < 2) continue;
                if (!explicit_ratio && actual >= 5 && !same_beam && span != static_cast<std::size_t>(actual)) continue;
                const BigInt a = actual;
                const BigInt normal_big = normal;
                for (const auto& p : partials) {
                    if (p.nominal_ticks == 0 || p.nominal_ticks % a != 0) continue;
                    const BigInt unit_ticks = p.nominal_ticks / a;
                    if (grid % unit_ticks != 0) continue;
                    const BigInt inverse = grid / unit_ticks;
                    if (!is_power_of_two(inverse)) continue;
                    const double prior = explicit_ratio ? 0.95 : ((same_beam && actual == 3) ? 0.55 : 0.22);
                    edges[i].push_back({j, actual, normal, unit_ticks * normal_big,
                                        p.log_score + std::log(prior), p.choices, !explicit_ratio});
                }
            }
        }
    }
    return edges;
}

struct Step {
    int type{0};
    std::size_t index{0};
    std::size_t choice_index{0};
    BigInt next_ticks{0};
    std::size_t next_rank{0};
};
struct PathEntry {
    double log_score{0.0};
    long long order_key{0};
    Step step;
};
using StateMap = std::map<BigInt, BigInt>;
using PathMap = std::map<BigInt, std::vector<PathEntry>>;

std::string tuplet_text(int actual, int normal) {
    return std::to_string(actual) + ":" + std::to_string(normal);
}

std::string lower(std::string s) {
    std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
    return s;
}

struct PitchPosition {
    char letter{'C'};
    int octave{4};
    bool on_grid{true};
};

PitchPosition map_v_to_pitch(const std::string& clef, double v, int octave_shift) {
    struct Anchor { char letter; int octave; };
    static const std::map<std::string, Anchor> anchors = {
        {"treble", {'B', 4}}, {"bass", {'D', 3}},
        {"alto", {'C', 4}}, {"tenor", {'A', 3}}
    };
    auto found = anchors.find(lower(clef.empty() ? "treble" : clef));
    if (found == anchors.end()) throw std::invalid_argument("unsupported clef: " + clef);
    const double raw_step = -v * 2.0;
    const int step = static_cast<int>(std::floor(raw_step + 0.5));
    const double residual = std::abs(raw_step - static_cast<double>(step)) * 0.5;
    const std::string letters = "CDEFGAB";
    int idx = static_cast<int>(letters.find(found->second.letter)) + step;
    int octave = found->second.octave + octave_shift;
    while (idx < 0) { idx += 7; --octave; }
    while (idx >= 7) { idx -= 7; ++octave; }
    return {letters[static_cast<std::size_t>(idx)], octave, residual <= 0.28};
}

std::map<char, int> key_alterations(const std::string& key_name) {
    static const std::map<std::string, int> fifths = {
        {"c",0},{"am",0},{"g",1},{"em",1},{"d",2},{"bm",2},{"a",3},{"f#m",3},
        {"e",4},{"c#m",4},{"b",5},{"g#m",5},{"f#",6},{"d#m",6},{"c#",7},{"a#m",7},
        {"f",-1},{"dm",-1},{"bb",-2},{"gm",-2},{"eb",-3},{"cm",-3},{"ab",-4},{"fm",-4},
        {"db",-5},{"bbm",-5},{"gb",-6},{"ebm",-6},{"cb",-7},{"abm",-7}
    };
    static const std::string sharp_order = "FCGDAEB";
    static const std::string flat_order = "BEADGCF";
    const std::string key = lower(key_name.empty() ? "C" : key_name);
    const auto f = fifths.find(key);
    if (f == fifths.end()) throw std::invalid_argument("unsupported key: " + key_name);
    std::map<char, int> result{{'C',0},{'D',0},{'E',0},{'F',0},{'G',0},{'A',0},{'B',0}};
    if (f->second > 0) {
        for (int i = 0; i < f->second; ++i) result[sharp_order[static_cast<std::size_t>(i)]] = 1;
    } else {
        for (int i = 0; i < -f->second; ++i) result[flat_order[static_cast<std::size_t>(i)]] = -1;
    }
    return result;
}

int accidental_value(const std::string& kind) {
    const std::string k = lower(kind);
    if (k == "sharp" || k == "#") return 1;
    if (k == "flat" || k == "b") return -1;
    if (k == "natural" || k == "nat") return 0;
    if (k == "double_sharp" || k == "x") return 2;
    if (k == "double_flat" || k == "bb") return -2;
    throw std::invalid_argument("unsupported accidental: " + kind);
}

std::string pitch_key(char letter, int octave) {
    return std::string(1, letter) + std::to_string(octave);
}

} // namespace

std::vector<Candidate> normalize_candidates(const std::vector<Candidate>& candidates) {
    std::map<std::string, Candidate> by_duration;
    for (auto candidate : candidates) {
        candidate.confidence = std::max(1e-6, std::min(1.0, candidate.confidence));
        const std::string key = candidate.duration.str();
        auto it = by_duration.find(key);
        if (it == by_duration.end() || candidate.confidence > it->second.confidence) {
            if (candidate.reading.empty()) candidate.reading = key;
            if (candidate.hypothesis.empty()) candidate.hypothesis = "direct";
            by_duration[key] = std::move(candidate);
        }
    }
    std::vector<Candidate> result;
    result.reserve(by_duration.size());
    for (auto& pair : by_duration) result.push_back(std::move(pair.second));
    std::stable_sort(result.begin(), result.end(), [](const Candidate& a, const Candidate& b) {
        return a.confidence > b.confidence;
    });
    return result;
}

bool is_compound_meter(int numerator, int denominator) {
    return denominator == 8 && numerator >= 6 && numerator % 3 == 0;
}
Rational beat_duration_of(int numerator, int denominator) {
    return is_compound_meter(numerator, denominator) ? Rational(3, 8) : Rational(1, denominator);
}

RhythmResult run_rhythm_dp(const std::vector<Event>& input_events,
                           const Rational& target,
                           const RhythmOptions& options) {
    RhythmResult result;
    const std::size_t n = input_events.size();
    const std::size_t limit = std::max<std::size_t>(1, options.limit);
    const std::size_t max_states = std::max<std::size_t>(1, options.max_states);
    const Rational beat = beat_duration_of(options.meter_num, options.meter_den);

    BigInt grid = lcm(BigInt(27720 * 64), target.denominator());
    grid = lcm(grid, beat.denominator());
    for (const auto& ev : input_events) {
        for (const auto& c : ev.candidates) grid = lcm(grid, c.duration.denominator());
    }
    result.grid = grid;
    const auto to_ticks = [&grid](const Rational& r) -> BigInt {
        return r.numerator() * (grid / r.denominator());
    };
    const BigInt target_ticks = to_ticks(target);
    const BigInt beat_ticks = to_ticks(beat);

    std::vector<TickEvent> events;
    events.reserve(n);
    for (const auto& original : input_events) {
        TickEvent ev;
        ev.value = original;
        ev.value.candidates = normalize_candidates(original.candidates);
        for (const auto& c : ev.value.candidates) ev.candidates.push_back({c, to_ticks(c.duration)});
        events.push_back(std::move(ev));
    }

    const auto tuplet_edges = options.allow_tuplets
        ? build_tuplet_edges(events, grid, options.meter_num, options.meter_den, options.allow_implicit_tuplets)
        : std::vector<std::vector<TupletEdge>>(n);

    std::vector<BigInt> suffix_min(n + 1, 0), suffix_max(n + 1, 0);
    for (std::size_t ri = n; ri-- > 0;) {
        bool have_min = false;
        BigInt mn = 0, mx = 0;
        for (const auto& c : events[ri].candidates) {
            if (!have_min || c.ticks < mn) mn = c.ticks;
            if (!have_min || c.ticks > mx) mx = c.ticks;
            have_min = true;
        }
        suffix_min[ri] = suffix_min[ri + 1] + (have_min ? mn : BigInt(0));
        suffix_max[ri] = suffix_max[ri + 1] + mx;
        for (const auto& te : tuplet_edges[ri]) {
            const BigInt tmin = suffix_min[te.to] + te.sound_ticks;
            const BigInt tmax = suffix_max[te.to] + te.sound_ticks;
            if (tmin < suffix_min[ri]) suffix_min[ri] = tmin;
            if (tmax > suffix_max[ri]) suffix_max[ri] = tmax;
        }
    }
