            std::size_t current_rank = root_rank;
            while (current_i < n) {
                const auto state_it = best[current_i].find(current_ticks);
                if (state_it == best[current_i].end() || current_rank >= state_it->second.size()) break;
                const Step step = state_it->second[current_rank].step;
                if (step.type == 0) {
                    const auto& c = events[step.index].candidates[step.choice_index].value;
                    solution.events.push_back({events[step.index].value.id,
                        Rational(current_ticks, grid), c.duration, !c.duration.is_zero(),
                        c.confidence, c.hypothesis, c.reading, ""});
                    current_i = step.index + 1;
                    current_ticks = step.next_ticks;
                    current_rank = step.next_rank;
                } else {
                    const auto& te = tuplet_edges[current_i][step.index];
                    BigInt local_onset = current_ticks;
                    for (const auto& choice : te.choices) {
                        const Rational sound_duration = choice.candidate.duration.mul(Rational(te.normal, te.actual));
                        const std::string hyp = te.implicit ? "implicit_tuplet" : "tuplet";
                        solution.events.push_back({events[choice.event_index].value.id,
                            Rational(local_onset, grid), sound_duration, true,
                            choice.candidate.confidence, hyp,
                            choice.candidate.reading + " in " + tuplet_text(te.actual, te.normal),
                            tuplet_text(te.actual, te.normal)});
                        local_onset += (choice.nominal_ticks * te.normal) / te.actual;
                    }
                    current_i = te.to;
                    current_ticks = step.next_ticks;
                    current_rank = step.next_rank;
                }
            }
            result.solutions.push_back(std::move(solution));
        }
    }

    for (std::size_t i = 0; i < n; ++i) {
        EventSupport support;
        support.event_id = events[i].value.id;
        for (std::size_t ci = 0; ci < events[i].candidates.size(); ++ci) {
            if (candidate_counts[i][ci] > 0) {
                support.supported.push_back({events[i].candidates[ci].value.duration,
                    events[i].candidates[ci].value.hypothesis, candidate_counts[i][ci]});
            }
        }
        const bool tuplet_used = std::any_of(tuplet_used_counts[i].begin(), tuplet_used_counts[i].end(),
            [](const BigInt& count) { return count > 0; });
        support.determined = support.supported.size() == 1 && !tuplet_used;
        result.event_support.push_back(std::move(support));
    }
    result.status = result.valid_count == 1 ? "resolved_unique" : "ambiguous";
    return result;
}

MeasureResult solve_measure(const Measure& measure, const MeasureOptions& options) {
    const int meter_num = measure.meter_num > 0 ? measure.meter_num : options.meter_num;
    const int meter_den = measure.meter_den > 0 ? measure.meter_den : options.meter_den;
    const Rational target(meter_num, meter_den);
    const std::string meter = std::to_string(meter_num) + "/" + std::to_string(meter_den);
    std::vector<Event> raw;
    raw.reserve(measure.events.size());
    for (const auto& source : measure.events) {
        Event ev = source;
        if (ev.kind == "measure_rest" || (ev.kind == "bar_rest" && measure.events.size() == 1)) {
            ev.candidates = normalize_candidates({Candidate{target, 0.99, "direct", "full_measure_rest"}});
        } else if (ev.hollow && ev.beam_count >= 1) {
            auto c = std::vector<Candidate>{{Rational(1,2), 0.85, "tremolo", "half_tremolo"}};
            c.insert(c.end(), ev.candidates.begin(), ev.candidates.end());
            ev.candidates = normalize_candidates(c);
        } else ev.candidates = normalize_candidates(ev.candidates);
        raw.push_back(std::move(ev));
    }

    MeasureResult out;
    out.measure_id = measure.id;
    out.meter = meter;
    if (raw.empty() && measure.unclaimed.empty()) {
        out.verdict = "empty";
        return out;
    }

    RhythmOptions direct_opts;
    direct_opts.meter_num = meter_num; direct_opts.meter_den = meter_den;
    direct_opts.allow_tuplets = true; direct_opts.allow_implicit_tuplets = false;
    direct_opts.limit = options.solution_limit;
    direct_opts.system_anchors = options.system_anchors;
    const RhythmResult direct = run_rhythm_dp(raw, target, direct_opts);
    const bool has_strong_unclaimed = std::any_of(measure.unclaimed.begin(), measure.unclaimed.end(),
        [](const Event& ev) { return ev.strong_rest; });
    if (direct.status == "resolved_unique" && !has_strong_unclaimed) {
        out.verdict = "proven"; out.level = 0; out.valid_count = direct.valid_count;
        out.solutions = direct.solutions; out.event_support = direct.event_support;
        return out;
    }
    if (direct.status == "ambiguous" && !options.probe) {
        out.verdict = "ambiguous"; out.level = 0; out.valid_count = direct.valid_count;
        out.solutions = direct.solutions; out.event_support = direct.event_support;
        std::map<std::pair<std::string,std::string>, ProbeQuery> queries;
        for (const auto& solution : direct.solutions) {
            for (const auto& assignment : solution.events) {
                if (assignment.hypothesis == "direct" || assignment.hypothesis == "none") continue;
                const auto key = std::make_pair(assignment.event_id, assignment.hypothesis);
                auto& query = queries[key];
                query.event_id = assignment.event_id;
                query.hypothesis = assignment.hypothesis;
                query.reading = assignment.reading;
                ++query.support_in_top_k;
                const auto event = std::find_if(raw.begin(), raw.end(), [&](const Event& ev) {
                    return ev.id == assignment.event_id;
                });
                if (event != raw.end()) { query.u = event->u; query.v = event->v; }
            }
        }
        for (const auto& entry : queries) out.probes.push_back(entry.second);
        const double half = direct.solutions.size() / 2.0;
        std::stable_sort(out.probes.begin(), out.probes.end(), [&](const ProbeQuery& x, const ProbeQuery& y) {
            return std::abs(static_cast<double>(x.support_in_top_k) - half) <
                   std::abs(static_cast<double>(y.support_in_top_k) - half);
        });
        return out;
    }

    // Detect a likely missing barline when the first-candidate durations close a
    // full measure before the final event, matching the original JS fallback.
    Rational accumulated(0, 1);
    std::vector<std::pair<std::size_t, double>> cuts;
    for (std::size_t i = 0; i + 1 < raw.size(); ++i) {
        if (!raw[i].candidates.empty()) accumulated = accumulated.add(raw[i].candidates.front().duration);
        if (accumulated == target) {
            cuts.emplace_back(i, (raw[i].u + raw[i + 1].u) / 2.0);
            accumulated = Rational(0, 1);
        }
    }
    if (accumulated == target && !cuts.empty()) {
        out.verdict = "missed_barline"; out.level = 2; out.suggested_cuts = std::move(cuts);
        return out;
    }

    // Multi-voice escalation: opposite stem directions form independent rhythmic streams.
    // Shared unisons are intentionally present in both streams, matching brain.js.
    std::vector<Event> voice_up, voice_down, neutral;
    for (const auto& ev : raw) {
        if (ev.shared_unison) { voice_up.push_back(ev); voice_down.push_back(ev); }
        else if (ev.direction == "up") voice_up.push_back(ev);
        else if (ev.direction == "down") voice_down.push_back(ev);
        else neutral.push_back(ev);
    }
    if (!voice_up.empty() && !voice_down.empty()) {
        auto duration_sum = [](const std::vector<Event>& events) {
            Rational total(0,1);
            for (const auto& ev : events)
                if (!ev.candidates.empty()) total = total.add(ev.candidates.front().duration);
            return total;
        };
        for (const auto& ev : neutral) {
            if (duration_sum(voice_up) < duration_sum(voice_down)) voice_up.push_back(ev);
            else voice_down.push_back(ev);
        }
        const auto by_u = [](const Event& a, const Event& b) { return a.u < b.u; };
        std::stable_sort(voice_up.begin(), voice_up.end(), by_u);
        std::stable_sort(voice_down.begin(), voice_down.end(), by_u);
        RhythmOptions voice_opts = direct_opts;
        voice_opts.allow_implicit_tuplets = true;
        const RhythmResult up_result = run_rhythm_dp(voice_up, target, voice_opts);
        const RhythmResult down_result = run_rhythm_dp(voice_down, target, voice_opts);
        if (up_result.valid_count > 0 && down_result.valid_count > 0) {
            out.verdict = "proven_polyphonic"; out.level = 2;
            out.voices.push_back({"voice1_up", up_result.status, up_result.valid_count, up_result.solutions});
            out.voices.push_back({"voice2_down", down_result.status, down_result.valid_count, down_result.solutions});
            return out;
        }
    }

    // Repair hypotheses from the original algorithm: fill-state flips, missed or
    // spurious beams/flags, predicted augmentation dots, and optional grace notes.
    std::vector<Event> repaired;
    repaired.reserve(raw.size() + measure.unclaimed.size());
    for (auto ev : raw) {
        if (ev.candidates.empty()) { repaired.push_back(std::move(ev)); continue; }
        auto cands = ev.candidates;
        const Rational duration = cands.front().duration;
        if (ev.kind == "note" || ev.kind == "chord") {
            if (duration == Rational(1,2) && ev.beam_count == 0 && ev.flag_count == 0)
                cands.push_back({Rational(1,4), 0.18, "fill_flip", "filled_head_misread_hollow"});
            else if (duration == Rational(1,4) && ev.beam_count == 0 && ev.flag_count == 0)
                cands.push_back({Rational(1,2), 0.18, "fill_flip", "hollow_head_misread_filled"});
            if (duration == Rational(1,4)) cands.push_back({Rational(1,8), 0.16, "beam_or_flag_missed", "missed_beam_or_flag"});
            else if (duration == Rational(1,8)) {
                cands.push_back({Rational(1,16), 0.15, "beam_or_flag_missed", "missed_second_beam_or_flag"});
                cands.push_back({Rational(1,4), 0.15, "beam_or_flag_extra", "spurious_beam_or_flag"});
            } else if (duration == Rational(1,16)) {
                cands.push_back({Rational(1,8), 0.16, "beam_or_flag_extra", "spurious_second_beam_or_flag"});
                cands.push_back({Rational(1,32), 0.12, "beam_or_flag_missed", "missed_third_beam_or_flag"});
            }
            if (ev.dots == 0 && duration <= Rational(1,2))
                cands.push_back({duration.mul(Rational(3,2)), 0.17, "dot_pred", "predicted_augmentation_dot"});
            cands.push_back({Rational(0,1), 0.08, "grace_or_spurious", "grace_note_or_false_stem"});
        }
        ev.candidates = normalize_candidates(cands);
        repaired.push_back(std::move(ev));
    }
    for (std::size_t i = 0; i < measure.unclaimed.size(); ++i) {
        Event ev = measure.unclaimed[i];
        if (ev.id.empty()) ev.id = "unclaimed_" + std::to_string(repaired.size());
        ev.kind = "unclaimed"; ev.has_ink = true;
        ev.candidates = normalize_candidates({
            {Rational(0,1),0.65,"none","ignore_unclaimed_ink"},
            {Rational(1,4),0.12,"unclaimed_rest","quarter_rest_or_missed_note"},
            {Rational(1,8),0.12,"unclaimed_rest","eighth_rest_or_missed_note"},
            {Rational(1,16),0.08,"unclaimed_rest","sixteenth_rest_or_missed_note"},
            {Rational(3,8),0.05,"unclaimed_rest","dotted_quarter_rest"},
            {Rational(3,16),0.05,"unclaimed_rest","dotted_eighth_rest"},
            {Rational(1,2),0.06,"unclaimed_rest","half_rest"}
        });
        repaired.push_back(std::move(ev));
    }
    std::stable_sort(repaired.begin(), repaired.end(), [](const Event& a, const Event& b) { return a.u < b.u; });

    RhythmOptions repair_opts = direct_opts;
    repair_opts.allow_implicit_tuplets = true;
    RhythmResult repaired_result = run_rhythm_dp(repaired, target, repair_opts);
    std::vector<ProbeQuery> executed;
    if (options.probe && repaired_result.valid_count > 0) {
        for (int iteration = 0; iteration < 6; ++iteration) {
            struct QueryKey { std::string id; std::string hypothesis; };
            std::map<std::pair<std::string,std::string>, ProbeQuery> queries;
            for (const auto& solution : repaired_result.solutions) {
                for (const auto& assignment : solution.events) {
                    if (assignment.hypothesis == "direct" || assignment.hypothesis == "none") continue;
                    const auto key = std::make_pair(assignment.event_id, assignment.hypothesis);
                    auto& q = queries[key];
                    q.event_id = assignment.event_id; q.hypothesis = assignment.hypothesis;
                    q.reading = assignment.reading; ++q.support_in_top_k;
                    auto ev = std::find_if(repaired.begin(), repaired.end(), [&](const Event& e) { return e.id == assignment.event_id; });
                    if (ev != repaired.end()) { q.u = ev->u; q.v = ev->v; }
                }
            }
            if (queries.empty()) break;
            const double half = repaired_result.solutions.size() / 2.0;
            std::vector<ProbeQuery> ranked;
            for (const auto& item : queries) {
                const bool already = std::any_of(executed.begin(), executed.end(), [&](const ProbeQuery& q) {
                    return q.event_id == item.second.event_id && q.hypothesis == item.second.hypothesis;
                });
                if (!already) ranked.push_back(item.second);
            }
            if (ranked.empty()) break;
            std::stable_sort(ranked.begin(), ranked.end(), [&](const ProbeQuery& a, const ProbeQuery& b) {
                return std::abs(static_cast<double>(a.support_in_top_k) - half) <
                       std::abs(static_cast<double>(b.support_in_top_k) - half);
            });
