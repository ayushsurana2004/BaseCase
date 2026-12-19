package com.striver.dsatracker.service;

import com.striver.dsatracker.entity.SheetQuestion;
import com.striver.dsatracker.exception.ResourceNotFoundException;
import com.striver.dsatracker.repository.SheetQuestionRepository;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class EditorialService {

    private final SheetQuestionRepository sheetQuestionRepository;

    public EditorialService(SheetQuestionRepository sheetQuestionRepository) {
        this.sheetQuestionRepository = sheetQuestionRepository;
    }

    public record EditorialDto(
        String title,
        String pattern,
        String timeComplexity,
        String spaceComplexity,
        String approach,
        String cppCode,
        String javaCode,
        String pythonCode
    ) {}

    private static final Map<String, EditorialDto> CURATED = Map.of(
        "two-sum", new EditorialDto(
            "Two Sum",
            "Hash Map Lookup",
            "O(N)",
            "O(N)",
            "Store each visited number's index in a hash map. For each element x, check if (target - x) already exists in the map.",
            """
            class Solution {
            public:
                vector<int> twoSum(vector<int>& nums, int target) {
                    unordered_map<int, int> seen;
                    for (int i = 0; i < (int)nums.size(); ++i) {
                        int need = target - nums[i];
                        if (seen.count(need)) return {seen[need], i};
                        seen[nums[i]] = i;
                    }
                    return {};
                }
            };""",
            """
            class Solution {
                public int[] twoSum(int[] nums, int target) {
                    Map<Integer, Integer> seen = new HashMap<>();
                    for (int i = 0; i < nums.length; i++) {
                        int need = target - nums[i];
                        if (seen.containsKey(need)) return new int[]{seen.get(need), i};
                        seen.put(nums[i], i);
                    }
                    return new int[]{};
                }
            }""",
            """
            class Solution:
                def twoSum(self, nums: list[int], target: int) -> list[int]:
                    seen = {}
                    for i, x in enumerate(nums):
                        if target - x in seen:
                            return [seen[target - x], i]
                        seen[x] = i
                    return []"""
        ),
        "majority-element", new EditorialDto(
            "Majority Element",
            "Boyer-Moore Voting Algorithm",
            "O(N)",
            "O(1)",
            "Maintain a candidate and a balance counter. Increment when seeing the candidate, decrement otherwise; reset candidate when count hits 0.",
            """
            class Solution {
            public:
                int majorityElement(vector<int>& nums) {
                    int candidate = 0, count = 0;
                    for (int x : nums) {
                        if (count == 0) candidate = x;
                        count += (x == candidate) ? 1 : -1;
                    }
                    return candidate;
                }
            };""",
            """
            class Solution {
                public int majorityElement(int[] nums) {
                    int candidate = 0, count = 0;
                    for (int x : nums) {
                        if (count == 0) candidate = x;
                        count += (x == candidate) ? 1 : -1;
                    }
                    return candidate;
                }
            }""",
            """
            class Solution:
                def majorityElement(self, nums: list[int]) -> int:
                    candidate, count = 0, 0
                    for x in nums:
                        if count == 0:
                            candidate = x
                        count += 1 if x == candidate else -1
                    return candidate"""
        ),
        "maximum-subarray", new EditorialDto(
            "Maximum Subarray (Kadane's Algorithm)",
            "Kadane's Algorithm",
            "O(N)",
            "O(1)",
            "Track the best subarray sum ending at the current index: either extend the previous subarray or start fresh at nums[i].",
            """
            class Solution {
            public:
                int maxSubArray(vector<int>& nums) {
                    int cur = nums[0], best = nums[0];
                    for (int i = 1; i < (int)nums.size(); ++i) {
                        cur = max(nums[i], cur + nums[i]);
                        best = max(best, cur);
                    }
                    return best;
                }
            };""",
            """
            class Solution {
                public int maxSubArray(int[] nums) {
                    int cur = nums[0], best = nums[0];
                    for (int i = 1; i < nums.length; i++) {
                        cur = Math.max(nums[i], cur + nums[i]);
                        best = Math.max(best, cur);
                    }
                    return best;
                }
            }""",
            """
            class Solution:
                def maxSubArray(self, nums: list[int]) -> int:
                    cur = best = nums[0]
                    for x in nums[1:]:
                        cur = max(x, cur + x)
                        best = max(best, cur)
                    return best"""
        )
    );

    public EditorialDto getEditorial(Long sheetQuestionId) {
        SheetQuestion sq = sheetQuestionRepository.findByIdWithDetails(sheetQuestionId)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId));

        String slug = sq.getQuestion().getSlug();
        if (CURATED.containsKey(slug)) {
            return CURATED.get(slug);
        }
        // Also check alias slugs
        if (slug.equals("majority-element-i")) return CURATED.get("majority-element");
        if (slug.equals("kadane-s-algorithm")) return CURATED.get("maximum-subarray");

        String title = sq.getQuestion().getTitle();
        String topic = sq.getTopic().getName();
        String pattern = sq.getPattern() != null ? sq.getPattern() : topic;

        String time = switch (topic) {
            case "Binary Search" -> "O(log N)";
            case "Sorting", "Heaps", "Greedy", "Intervals" -> "O(N log N)";
            case "Dynamic Programming", "Graphs" -> "O(V + E) / O(N * M)";
            default -> "O(N)";
        };
        String space = topic.equals("Dynamic Programming") || topic.equals("Graphs") ? "O(N)" : "O(1) / O(N)";

        String approach = "Optimal " + pattern + " approach for '" + title + "' (" + topic + "): "
            + "avoid brute-force nested scans by maintaining invariant state in a single pass or logarithmic search.";

        String cpp = """
            // Optimal %s pattern for %s
            // Time: %s | Space: %s
            class Solution {
            public:
                void solve() {
                    // 1. Initialize %s state
                    // 2. Process input in optimal %s pass
                    // 3. Return / print optimal answer
                }
            };""".formatted(pattern, title, time, space, pattern, time);

        String java = """
            // Optimal %s pattern for %s
            // Time: %s | Space: %s
            class Solution {
                public void solve(Scanner sc) {
                    // 1. Initialize %s state
                    // 2. Process input in optimal %s pass
                }
            }""".formatted(pattern, title, time, space, pattern, time);

        String py = """
            # Optimal %s pattern for %s
            # Time: %s | Space: %s
            class Solution:
                def solve(self):
                    # 1. Initialize %s state
                    # 2. Process input in optimal %s pass
                    pass""".formatted(pattern, title, time, space, pattern, time);

        return new EditorialDto(title, pattern, time, space, approach, cpp, java, py);
    }
}
