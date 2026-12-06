cmake_minimum_required(VERSION 3.16)
project(bete_search_cpp17 VERSION 0.1.0 LANGUAGES CXX)
option(BETE_BUILD_TESTS "Build the native C++ test suite" ON)
find_package(Boost REQUIRED)

add_library(bete_brain STATIC src/brain.cpp)
target_include_directories(bete_brain PUBLIC
    \${CMAKE_CURRENT_SOURCE_DIR}/include
    \${Boost_INCLUDE_DIRS}
)
target_compile_features(bete_brain PUBLIC cxx_std_17)
target_compile_options(bete_brain PRIVATE
    $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-Wpedantic>
)
if(BETE_BUILD_TESTS)
    enable_testing()
    add_executable(bete_brain_tests tests/test_brain.cpp)
    target_link_libraries(bete_brain_tests PRIVATE bete_brain)
    add_test(NAME bete_brain_tests COMMAND bete_brain_tests)
endif()
