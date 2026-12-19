| Path | Size | Before median (ms) | After median (ms) | Speedup |
| --- | --- | ---: | ---: | ---: |
| recipe_parse_paste | realistic | 0.131 | 0.116 | 1.12x |
| recipe_parse_paste | large | 1.675 | 1.278 | 1.31x |
| recipe_parse_social_caption | realistic | 0.058 | 0.059 | 0.99x |
| recipe_parse_social_caption | large | 2.292 | 2.260 | 1.01x |
| ingredient_line_parse | realistic | 0.127 | 0.167 | 0.76x |
| ingredient_line_parse | large | 1.588 | 1.244 | 1.28x |
| recipe_grounding | realistic | 2.428 | 0.134 | 18.13x |
| recipe_grounding | large | 671.365 | 2.875 | 233.50x ✅ |
| grocery_merge | realistic | 0.180 | 0.164 | 1.10x |
| grocery_merge | large | 2.039 | 2.003 | 1.02x |
| aisle_resolve | realistic | 0.217 | 0.195 | 1.12x |
| aisle_resolve | large | 3.513 | 2.633 | 1.33x |
| pantry_coverage_score | realistic | 0.723 | 0.057 | 12.72x |
| pantry_coverage_score | large | 2.619 | 0.245 | 10.69x |
| pantry_aware_search_boost | realistic | 67.599 | 0.634 | 106.61x ✅ |
| pantry_aware_search_boost | large | 1624.010 | 5.175 | 313.83x ✅ |
| pantry_aware_search_off | realistic | 62.289 | 0.006 | 11249.67x ✅ |
| pantry_aware_search_off | large | 1633.307 | 0.032 | 51268.35x ✅ |
| library_filter | realistic | 0.031 | 0.017 | 1.81x |
| library_filter | large | 0.136 | 0.052 | 2.60x |
| meal_plan_week_format | realistic | 1.026 | 0.023 | 45.41x |
| meal_plan_week_format | large | 104.596 | 4.327 | 24.17x |
| meal_plan_hydrate_and_grocery_preview | realistic | 1.634 | 0.481 | 3.40x |
| meal_plan_hydrate_and_grocery_preview | large | 5.115 | 2.082 | 2.46x |
| sqlite_recipe_list_search | realistic | 0.247 | 0.163 | 1.51x |
| sqlite_recipe_list_search | large | 1.273 | 1.007 | 1.26x |
| sqlite_recipe_rw_batch | realistic | 5.899 | 1.118 | 5.28x |
| sqlite_recipe_rw_batch | large | 17.922 | 4.367 | 4.10x |
| grocery_group_filter | realistic | 0.013 | 0.011 | 1.17x |
| grocery_group_filter | large | 0.458 | 0.399 | 1.15x |
| pantry_name_match_pairs | realistic | 0.614 | 0.113 | 5.45x |
| pantry_name_match_pairs | large | 14.811 | 3.102 | 4.77x |
