#pragma once
#include "bete/rational.hpp"
#include <cstddef>
#include <functional>
#include <map>
#include <optional>
#include <set>
#include <string>
#include <unordered_map>
#include <vector>

namespace bete::brain {
struct Candidate {
    Rational duration;
    double confidence{1.0};
    std::string hypothesis{"direct"};
    std::string reading;
};
struct TupletMark { int actual{3}; int normal{2}; std::size_t end_index{0}; };
struct Event {
    std::string id;
    std::string kind{"note"};
    std::vector<Candidate> candidates;
    std::string beam_group;
    int beam_count{0}, flag_count{0}, dots{0};
    bool hollow{false}, has_ink{false}, shared_unison{false}, strong_rest{false};
    std::string direction;
    double u{0.0}, v{0.0};
    std::optional<TupletMark> tuplet;
};
struct RhythmOptions {
    std::size_t limit{12}, max_states{250000};
    int meter_num{4}, meter_den{4};
    bool allow_tuplets{true}, allow_implicit_tuplets{false};
    double group_penalty{0.25};
    std::unordered_map<std::string, Rational> system_anchors;
};
struct AssignedEvent {
    std::string event_id;
    Rational onset, duration;
    bool present{true};
    double confidence{1.0};
    std::string hypothesis, reading, tuplet;
};
struct RhythmSolution { double log_score{0.0}; std::vector<AssignedEvent> events; };
struct SupportedCandidate { Rational duration; std::string hypothesis; BigInt count{0}; };
struct EventSupport { std::string event_id; bool determined{false}; std::vector<SupportedCandidate> supported; };
struct RhythmResult {
    std::string status{"inconsistent"};
    BigInt valid_count{0};
    std::string gap{"no_exact_combination"};
    Rational gap_duration{0,1}, min_total{0,1}, max_total{0,1};
    std::vector<RhythmSolution> solutions;
    std::vector<EventSupport> event_support;
    std::size_t states_visited{0};
    bool truncated{false};
    BigInt grid{1};
};
std::vector<Candidate> normalize_candidates(const std::vector<Candidate>& candidates);
bool is_compound_meter(int numerator, int denominator);
Rational beat_duration_of(int numerator, int denominator);
RhythmResult run_rhythm_dp(const std::vector<Event>& events, const Rational& target,
                           const RhythmOptions& options = {});

struct ProbeQuery {
    std::string event_id, hypothesis;
    double u{0.0}, v{0.0};
    std::string reading;
    std::size_t support_in_top_k{0};
    bool answered{false}, confirmed{false};
    double answer_confidence{0.95};
};
struct ProbeAnswer { bool confirmed{false}; double confidence{0.95}; };
using Probe = std::function<ProbeAnswer(const ProbeQuery&)>;
struct Accidental { std::string kind; std::vector<std::string> alternatives; };
struct NoteInput {
    std::string id;
    double u{0.0}, v{0.0};
    std::string chord_id, stem_id;
    std::optional<Accidental> accidental;
    bool tie_from_previous{false}, tie_to_next{false};
    std::string tie_id;
};
struct Measure {
    std::string id, clef, key;
    // 0 means the meter is inherited from MeasureOptions / ScoreOptions.
    int meter_num{0}, meter_den{0};
    std::optional<int> octave_shift;
    std::vector<Event> events, unclaimed;
    std::vector<NoteInput> notes;
};
struct MeasureOptions {
    int meter_num{4}, meter_den{4};
    std::size_t solution_limit{12};
    Probe probe;
    std::unordered_map<std::string, Rational> system_anchors;
};
struct VoiceResult {
    std::string voice_id, status;
    BigInt valid_count{0};
    std::vector<RhythmSolution> solutions;
};
struct MeasureResult {
    std::string measure_id, verdict;
    int level{0};
    std::string meter;
    BigInt valid_count{0};
    std::string gap;
    Rational gap_duration{0,1}, raw_sum{0,1};
    std::vector<RhythmSolution> solutions;
    std::vector<EventSupport> event_support;
    std::vector<ProbeQuery> probes;
    std::vector<std::pair<std::size_t,double>> suggested_cuts;
    std::vector<VoiceResult> voices;
};
MeasureResult solve_measure(const Measure& measure, const MeasureOptions& options = {});

struct NotePitch {
    std::string id;
    char letter{'C'};
    int octave{4}, alteration{0}, midi{60};
    std::vector<int> candidate_midis;
    std::string source;
    bool certain{true};
    std::string tie_status{"none"};
};
struct TieEvent {
    std::string tie_id, source_note_id, note_id, status;
    int alteration{0};
};
struct PitchMeasure {
    std::string id, clef, key;
    std::optional<int> octave_shift;
    std::vector<NoteInput> notes;
};
struct PitchResult {
    std::string measure_id, status;
    std::vector<NotePitch> notes;
    std::vector<TieEvent> tie_events;
};
struct ScoreOptions {
    int meter_num{4}, meter_den{4};
    std::string clef{"treble"}, key{"C"};
    int octave_shift{0};
    std::size_t solution_limit{12};
    Probe probe;
    std::unordered_map<std::string, Rational> system_anchors;
};
struct ScoreMeasureResult {
    std::string measure_id;
    MeasureResult rhythm;
    PitchResult pitch;
};
class PitchTracker {
public:
    explicit PitchTracker(std::string clef = "treble", std::string key = "C", int octave_shift = 0);
    PitchResult resolve_measure(const PitchMeasure& measure);
    void reset_ties();
private:
    struct PendingTie { std::string source_note_id; char letter{'C'}; int octave{4}, alteration{0}; };
    std::string clef_, key_;
    int octave_shift_{0};
    std::unordered_map<std::string, PendingTie> pending_ties_;
};
int midi_of(char letter, int octave, int alteration);
std::vector<ScoreMeasureResult> solve_score(const std::vector<Measure>& measures,
                                            const ScoreOptions& options = {});
} // namespace bete::brain
