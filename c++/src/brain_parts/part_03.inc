
    std::vector<StateMap> forward(n + 1);
    forward[0][0] = 1;
    result.states_visited = 1;
    bool truncated = false;
    for (std::size_t i = 0; i < n && !truncated; ++i) {
        for (const auto& state : forward[i]) {
            const BigInt& elapsed = state.first;
            const BigInt& count = state.second;
            for (const auto& c : events[i].candidates) {
                const BigInt next = elapsed + c.ticks;
                if (next > target_ticks) continue;
                const BigInt rem = target_ticks - next;
                if (rem < suffix_min[i + 1] || rem > suffix_max[i + 1]) continue;
                auto it = forward[i + 1].find(next);
                if (it == forward[i + 1].end()) {
                    if (++result.states_visited > max_states) { truncated = true; break; }
                    forward[i + 1].emplace(next, count);
                } else it->second += count;
            }
            if (truncated) break;
            for (const auto& te : tuplet_edges[i]) {
                const BigInt next = elapsed + te.sound_ticks;
                if (next > target_ticks) continue;
                const BigInt rem = target_ticks - next;
                if (rem < suffix_min[te.to] || rem > suffix_max[te.to]) continue;
                auto it = forward[te.to].find(next);
                if (it == forward[te.to].end()) {
                    if (++result.states_visited > max_states) { truncated = true; break; }
                    forward[te.to].emplace(next, count);
                } else it->second += count;
            }
            if (truncated) break;
        }
    }
    if (truncated) {
        result.status = "incomplete";
        result.valid_count = 0;
        result.truncated = true;
        return result;
    }

    std::vector<StateMap> backward(n + 1);
    if (forward[n].find(target_ticks) != forward[n].end()) backward[n][target_ticks] = 1;
    std::vector<std::vector<BigInt>> candidate_counts(n);
    std::vector<std::vector<BigInt>> tuplet_used_counts(n);
    for (std::size_t i = 0; i < n; ++i) {
        candidate_counts[i].assign(events[i].candidates.size(), BigInt(0));
        tuplet_used_counts[i].assign(tuplet_edges[i].size(), BigInt(0));
    }

    for (std::size_t ri = n; ri-- > 0;) {
        for (const auto& state : forward[ri]) {
            const BigInt& elapsed = state.first;
            const BigInt& forward_count = state.second;
            BigInt completions = 0;
            for (std::size_t ci = 0; ci < events[ri].candidates.size(); ++ci) {
                const BigInt next = elapsed + events[ri].candidates[ci].ticks;
                auto b = backward[ri + 1].find(next);
                if (b != backward[ri + 1].end()) {
                    completions += b->second;
                    candidate_counts[ri][ci] += forward_count * b->second;
                }
            }
            for (std::size_t ti = 0; ti < tuplet_edges[ri].size(); ++ti) {
                const auto& te = tuplet_edges[ri][ti];
                const BigInt next = elapsed + te.sound_ticks;
                auto b = backward[te.to].find(next);
                if (b != backward[te.to].end()) {
                    completions += b->second;
                    tuplet_used_counts[ri][ti] += forward_count * b->second;
                }
            }
            if (completions > 0) backward[ri][elapsed] = completions;
        }
    }

    auto root_count = backward[0].find(0);
    result.valid_count = root_count == backward[0].end() ? BigInt(0) : root_count->second;
    if (result.valid_count == 0) {
        if (suffix_max[0] < target_ticks) {
            result.gap = "missing";
            result.gap_duration = Rational(target_ticks - suffix_max[0], grid);
        } else if (suffix_min[0] > target_ticks) {
            result.gap = "excess";
            result.gap_duration = Rational(suffix_min[0] - target_ticks, grid);
        }
        result.min_total = Rational(suffix_min[0], grid);
        result.max_total = Rational(suffix_max[0], grid);
        result.status = "inconsistent";
        return result;
    }

    std::vector<PathMap> best(n + 1);
    best[n][target_ticks] = {PathEntry{0.0, 0, Step{}}};
    for (std::size_t ri = n; ri-- > 0;) {
        const bool group_start = !events[ri].value.beam_group.empty() &&
            (ri == 0 || events[ri - 1].value.beam_group != events[ri].value.beam_group);
        const bool group_end = !events[ri].value.beam_group.empty() &&
            (ri + 1 == n || events[ri + 1].value.beam_group != events[ri].value.beam_group);
        for (const auto& state : backward[ri]) {
            const BigInt& elapsed = state.first;
            std::vector<PathEntry> merged;
            for (std::size_t ci = 0; ci < events[ri].candidates.size(); ++ci) {
                const auto& c = events[ri].candidates[ci];
                const BigInt next_ticks = elapsed + c.ticks;
                auto next_it = best[ri + 1].find(next_ticks);
                if (next_it == best[ri + 1].end()) continue;
                double own = std::log(c.value.confidence);
                if (beat_ticks > 0 && c.ticks > 0) {
                    if (group_start && elapsed % beat_ticks != 0) own += std::log(options.group_penalty);
                    if (group_end && next_ticks % beat_ticks != 0) own += std::log(options.group_penalty);
                }
                const auto anchor_it = options.system_anchors.find(events[ri].value.id);
                if (anchor_it != options.system_anchors.end() &&
                    Rational(elapsed, grid) != anchor_it->second) own += std::log(0.15);
                for (std::size_t rank = 0; rank < next_it->second.size(); ++rank) {
                    Step step; step.type = 0; step.index = ri; step.choice_index = ci;
                    step.next_ticks = next_ticks; step.next_rank = rank;
                    merged.push_back({own + next_it->second[rank].log_score,
                                      static_cast<long long>(ci * 1024 + rank), std::move(step)});
                }
            }
            for (std::size_t ti = 0; ti < tuplet_edges[ri].size(); ++ti) {
                const auto& te = tuplet_edges[ri][ti];
                const BigInt next_ticks = elapsed + te.sound_ticks;
                auto next_it = best[te.to].find(next_ticks);
                if (next_it == best[te.to].end()) continue;
                double own = te.log_score;
                if (beat_ticks > 0 && elapsed % beat_ticks != 0) own += std::log(options.group_penalty);
                for (std::size_t rank = 0; rank < next_it->second.size(); ++rank) {
                    Step step; step.type = 1; step.index = ti; step.next_ticks = next_ticks; step.next_rank = rank;
                    merged.push_back({own + next_it->second[rank].log_score,
                                      static_cast<long long>(50000 + ti * 1024 + rank), std::move(step)});
                }
            }
            const auto quantize = [](double score) { return std::llround(score * 1e9); };
            std::stable_sort(merged.begin(), merged.end(), [&](const PathEntry& a, const PathEntry& b) {
                const auto qa = quantize(a.log_score), qb = quantize(b.log_score);
                return qa == qb ? a.order_key < b.order_key : qa > qb;
            });
            if (merged.size() > limit) merged.resize(limit);
            if (!merged.empty()) best[ri][elapsed] = std::move(merged);
        }
    }

    auto root_paths = best[0].find(0);
    if (root_paths != best[0].end()) {
        for (std::size_t root_rank = 0; root_rank < root_paths->second.size(); ++root_rank) {
            RhythmSolution solution;
            solution.log_score = root_paths->second[root_rank].log_score;
            std::size_t current_i = 0;
            BigInt current_ticks = 0;
