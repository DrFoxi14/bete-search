cmake_minimum_required(VERSION 3.16)
project(bete_search_cpp17 VERSION 0.1.0 LANGUAGES CXX)
option(BETE_BUILD_TESTS "Build the native C++ test suite" ON)

add_library(bete_brain STATIC src/brain.cpp)
target_include_directories(bete_brain PUBLIC include)
target_compile_features(bete_brain PUBLIC cxx_std_17)
target_compile_options(bete_brain PRIVATE
    $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-Wpedantic>
)

add_library(bete_image STATIC src/image.cpp)
target_include_directories(bete_image PUBLIC include)
target_compile_features(bete_image PUBLIC cxx_std_17)
target_compile_options(bete_image PRIVATE
    $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-Wpedantic>
)

add_library(bete_lines STATIC src/lines.cpp)
target_include_directories(bete_lines PUBLIC include)
target_compile_features(bete_lines PUBLIC cxx_std_17)
target_compile_options(bete_lines PRIVATE
    $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-Wpedantic>
)
target_link_libraries(bete_lines PUBLIC bete_image)

add_library(bete_inspect STATIC src/inspect.cpp src/inspect_mass.cpp)
target_include_directories(bete_inspect PUBLIC include)
target_compile_features(bete_inspect PUBLIC cxx_std_17)
target_compile_options(bete_inspect PRIVATE
    $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-Wpedantic>
)
target_link_libraries(bete_inspect PUBLIC bete_lines)

add_library(bete_relations STATIC src/relations.cpp)
target_include_directories(bete_relations PUBLIC include)
target_compile_features(bete_relations PUBLIC cxx_std_17)
target_compile_options(bete_relations PRIVATE
    $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-Wpedantic>
)
target_link_libraries(bete_relations PUBLIC bete_inspect)

if(BETE_BUILD_TESTS)
    enable_testing()
    add_executable(bete_brain_tests tests/test_brain.cpp)
    target_link_libraries(bete_brain_tests PRIVATE bete_brain)
    add_test(NAME bete_brain_tests COMMAND bete_brain_tests)

    add_executable(bete_image_tests tests/test_image.cpp)
    target_link_libraries(bete_image_tests PRIVATE bete_image)
    add_test(NAME bete_image_tests COMMAND bete_image_tests)

    add_executable(bete_lines_tests tests/test_lines.cpp)
    target_link_libraries(bete_lines_tests PRIVATE bete_lines)
    add_test(NAME bete_lines_tests COMMAND bete_lines_tests)

    add_executable(bete_inspect_tests tests/test_inspect.cpp)
    target_link_libraries(bete_inspect_tests PRIVATE bete_inspect)
    add_test(NAME bete_inspect_tests COMMAND bete_inspect_tests)

    add_executable(bete_relations_tests tests/test_relations.cpp)
    target_link_libraries(bete_relations_tests PRIVATE bete_relations)
    add_test(NAME bete_relations_tests COMMAND bete_relations_tests)
endif()
