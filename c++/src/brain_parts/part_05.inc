            const ProbeQuery query = ranked.front();
            const ProbeAnswer answer = options.probe(query);
            ProbeQuery recorded = query;
            recorded.answered = true;
            recorded.confirmed = answer.confirmed;
            recorded.answer_confidence = answer.confidence;
            executed.push_back(std::move(recorded));
            auto ev = std::find_if(repaired.begin(), repaired.end(), [&](const Event& e) { return e.id == query.event_id; });
            if (ev != repaired.end()) {
                if (!answer.confirmed) {
                    auto& cs = ev->candidates;
                    cs.erase(std::remove_if(cs.begin(), cs.end(), [&](const Candidate& c) {
                        return c.hypothesis == query.hypothesis;
                    }), cs.end());
                    repair_opts.allow_implicit_tuplets = query.hypothesis != "implicit_tuplet";
                    repaired_result = run_rhythm_dp(repaired, target, repair_opts);
                    if (repaired_result.valid_count == 0) break;
                } else {
                    for (auto& c : ev->candidates) if (c.hypothesis == query.hypothesis)
                        c.confidence = std::max(1e-6, std::min(1.0, answer.confidence));
                    repaired_result = run_rhythm_dp(repaired, target, repair_opts);
                    break;
                }
            }
        }
    }

    if (repaired_result.valid_count == 0) {
        out.verdict = "contradiction_confirmed"; out.level = 1;
        out.gap = direct.gap; out.gap_duration = direct.gap_duration;
        Rational raw_sum(0,1);
        for (const auto& ev : raw) if (!ev.candidates.empty()) raw_sum = raw_sum.add(ev.candidates.front().duration);
        out.raw_sum = raw_sum; out.probes = std::move(executed);
        return out;
    }
    const bool clear_winner = repaired_result.solutions.size() < 2 ||
        (repaired_result.solutions[0].log_score - repaired_result.solutions[1].log_score > std::log(3.0));
    out.verdict = (repaired_result.valid_count == 1 || (!executed.empty() && clear_winner))
        ? "resolved_by_constraint" : "ambiguous";
    out.level = 1; out.valid_count = repaired_result.valid_count;
    out.solutions = repaired_result.solutions; out.event_support = repaired_result.event_support;
    out.probes = std::move(executed);
    return out;
}

int midi_of(char letter, int octave, int alteration) {
    static const std::map<char, int> semitones = {{'C',0},{'D',2},{'E',4},{'F',5},{'G',7},{'A',9},{'B',11}};
    auto it = semitones.find(letter);
    if (it == semitones.end()) throw std::invalid_argument("invalid note letter");
    return (octave + 1) * 12 + it->second + alteration;
}

PitchTracker::PitchTracker(std::string clef, std::string key, int octave_shift)
    : clef_(std::move(clef)), key_(std::move(key)), octave_shift_(octave_shift) {}
void PitchTracker::reset_ties() { pending_ties_.clear(); }

PitchResult PitchTracker::resolve_measure(const PitchMeasure& measure) {
    if (!measure.clef.empty()) clef_ = measure.clef;
    if (!measure.key.empty()) key_ = measure.key;
    if (measure.octave_shift) octave_shift_ = *measure.octave_shift;
    const auto key_alt = key_alterations(key_);
    std::vector<NoteInput> notes = measure.notes;
    std::stable_sort(notes.begin(), notes.end(), [](const NoteInput& a, const NoteInput& b) { return a.u < b.u; });
    const auto incoming = pending_ties_;
    pending_ties_.clear();

    PitchResult out; out.measure_id = measure.id;
    if (notes.empty()) {
        for (const auto& item : incoming)
            out.tie_events.push_back({item.first, item.second.source_note_id, "", "broken_by_empty_measure", item.second.alteration});
        out.status = out.tie_events.empty() ? "resolved" : "review_required";
        return out;
    }

    std::vector<std::vector<std::size_t>> groups;
    std::vector<bool> visited(notes.size(), false);
    for (std::size_t i = 0; i < notes.size(); ++i) {
        if (visited[i]) continue;
        std::vector<std::size_t> group{i}; visited[i] = true;
        for (std::size_t j = i + 1; j < notes.size(); ++j) {
            if (visited[j]) continue;
            const bool same_chord = (!notes[i].chord_id.empty() && notes[i].chord_id == notes[j].chord_id) ||
                                    (!notes[i].stem_id.empty() && notes[i].stem_id == notes[j].stem_id);
            if (same_chord || std::abs(notes[j].u - notes[i].u) <= 0.3) {
                group.push_back(j); visited[j] = true;
            }
        }
        groups.push_back(std::move(group));
    }

    std::unordered_map<std::string, int> local_register;
    std::unordered_map<std::string, std::set<int>> uncertain_register;
    std::vector<std::optional<NotePitch>> results(notes.size());
    std::set<std::string> consumed_ties;

    for (const auto& group : groups) {
        std::vector<PitchPosition> positions(notes.size());
        std::vector<std::string> pitch_keys(notes.size());
        // First pass: accidentals in this onset update local state before any
        // note in the chord is resolved (so seconds/chords behave consistently).
        for (const auto idx : group) {
            const auto pos = map_v_to_pitch(clef_, notes[idx].v, octave_shift_);
            positions[idx] = pos;
            pitch_keys[idx] = pitch_key(pos.letter, pos.octave);
            const auto& accidental = notes[idx].accidental;
            if (accidental && !notes[idx].tie_from_previous) {
                std::vector<int> alternatives;
                const auto& names = accidental->alternatives.empty()
                    ? std::vector<std::string>{accidental->kind} : accidental->alternatives;
                for (const auto& name : names) alternatives.push_back(accidental_value(name));
                if (alternatives.empty()) alternatives.push_back(accidental_value(accidental->kind));
                local_register[pitch_keys[idx]] = alternatives.front();
                if (alternatives.size() == 1) uncertain_register.erase(pitch_keys[idx]);
                else uncertain_register[pitch_keys[idx]] = std::set<int>(alternatives.begin(), alternatives.end());
            }
        }
        // Second pass: resolve actual note pitches and any tie carry.
        for (const auto idx : group) {
            const auto& note = notes[idx];
            const auto pos = positions[idx];
            const auto& pkey = pitch_keys[idx];
            const bool has_local = local_register.find(pkey) != local_register.end();
            int alteration = has_local ? local_register[pkey] : key_alt.at(pos.letter);
            std::string source = has_local ? (note.accidental ? "local_accidental" : "measure_local_memory") : "key_signature";
            bool certain = pos.on_grid;
            std::set<int> options{alteration};
            auto uncertain = uncertain_register.find(pkey);
            if (uncertain != uncertain_register.end()) {
                certain = false;
                source = note.accidental ? "ambiguous_accidental_glyph" : "ambiguous_accidental_memory";
                options.insert(uncertain->second.begin(), uncertain->second.end());
            }

            std::string tie_status = "none";
            if (note.tie_from_previous && !note.tie_id.empty()) {
                const auto src = incoming.find(note.tie_id);
                if (src == incoming.end()) {
                    tie_status = "missing_source"; certain = false;
                } else if (src->second.letter != pos.letter || src->second.octave != pos.octave) {
                    tie_status = "pitch_mismatch"; certain = false;
                } else {
                    consumed_ties.insert(note.tie_id);
                    alteration = src->second.alteration;
                    options.clear(); options.insert(alteration);
                    source = "tie_carry"; tie_status = "continued";
                    if (note.accidental && accidental_value(note.accidental->kind) != alteration) {
                        tie_status = "accidental_conflict"; certain = false;
                    }
                }
                out.tie_events.push_back({note.tie_id, src == incoming.end() ? "" : src->second.source_note_id,
                    note.id, tie_status, alteration});
            }
            if (note.tie_to_next && !note.tie_id.empty() && certain) {
                pending_ties_[note.tie_id] = {note.id, pos.letter, pos.octave, alteration};
            }
            NotePitch result;
            result.id = note.id; result.letter = pos.letter; result.octave = pos.octave;
            result.alteration = alteration; result.midi = midi_of(pos.letter, pos.octave, alteration);
            for (const int alt : options) result.candidate_midis.push_back(midi_of(pos.letter, pos.octave, alt));
            result.source = source; result.certain = certain; result.tie_status = tie_status;
            results[idx] = std::move(result);
        }
    }

    for (const auto& item : incoming) {
        if (consumed_ties.find(item.first) == consumed_ties.end())
            out.tie_events.push_back({item.first, item.second.source_note_id, "", "target_not_detected", item.second.alteration});
    }
    bool review = false;
    for (auto& r : results) {
        if (r) { if (!r->certain) review = true; out.notes.push_back(std::move(*r)); }
    }
    for (const auto& tie : out.tie_events) if (tie.status != "continued") review = true;
    out.status = review ? "review_required" : "resolved";
    return out;
}


std::vector<ScoreMeasureResult> solve_score(const std::vector<Measure>& measures,
                                            const ScoreOptions& options) {
    PitchTracker tracker(options.clef, options.key, options.octave_shift);
    std::vector<ScoreMeasureResult> out;
    out.reserve(measures.size());

    MeasureOptions measure_options;
    measure_options.meter_num = options.meter_num;
    measure_options.meter_den = options.meter_den;
    measure_options.solution_limit = options.solution_limit;
    measure_options.probe = options.probe;
    measure_options.system_anchors = options.system_anchors;

    for (const auto& measure : measures) {
        ScoreMeasureResult item;
        item.measure_id = measure.id;
        item.rhythm = solve_measure(measure, measure_options);
        PitchMeasure pitch_measure;
        pitch_measure.id = measure.id;
        pitch_measure.clef = measure.clef;
        pitch_measure.key = measure.key;
        pitch_measure.octave_shift = measure.octave_shift;
        pitch_measure.notes = measure.notes;
        item.pitch = tracker.resolve_measure(pitch_measure);
        out.push_back(std::move(item));
    }

    if (out.size() >= 2 &&
        out.front().rhythm.verdict == "contradiction_confirmed" &&
        out.back().rhythm.verdict == "contradiction_confirmed") {
        const Rational target(options.meter_num, options.meter_den);
        if (out.front().rhythm.raw_sum.add(out.back().rhythm.raw_sum) == target) {
            out.front().rhythm.verdict = "proven_anacrusis";
            out.back().rhythm.verdict = "proven_closing_anacrusis";
        }
    }

    const Rational target(options.meter_num, options.meter_den);
    for (std::size_t i = 0; i + 1 < out.size(); ++i) {
        auto& a = out[i].rhythm;
        auto& b = out[i + 1].rhythm;
        if (a.gap == "missing" && b.gap == "missing" &&
            a.raw_sum.add(b.raw_sum) == target) {
            a.verdict = "false_barline_merge_next";
            b.verdict = "false_barline_merge_prev";
        }
    }
    return out;
}

} // namespace bete::brain
