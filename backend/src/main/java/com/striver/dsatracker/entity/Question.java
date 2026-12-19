package com.striver.dsatracker.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "questions")
public class Question {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, unique = true)
    private String slug;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Difficulty difficulty;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "leetcode_url", length = 500)
    private String leetcodeUrl;

    @Column(name = "gfg_url", length = 500)
    private String gfgUrl;

    @Column(name = "tuf_url", length = 500)
    private String tufUrl;

    @Column(name = "sample_input", columnDefinition = "TEXT")
    private String sampleInput;

    @Column(name = "sample_output", columnDefinition = "TEXT")
    private String sampleOutput;

    @Column(name = "function_meta", columnDefinition = "TEXT")
    private String functionMeta;

    @Column(name = "starter_code", columnDefinition = "TEXT")
    private String starterCode;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public Difficulty getDifficulty() { return difficulty; }
    public void setDifficulty(Difficulty difficulty) { this.difficulty = difficulty; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getLeetcodeUrl() { return leetcodeUrl; }
    public void setLeetcodeUrl(String leetcodeUrl) { this.leetcodeUrl = leetcodeUrl; }
    public String getGfgUrl() { return gfgUrl; }
    public void setGfgUrl(String gfgUrl) { this.gfgUrl = gfgUrl; }
    public String getTufUrl() { return tufUrl; }
    public void setTufUrl(String tufUrl) { this.tufUrl = tufUrl; }
    public String getSampleInput() { return sampleInput; }
    public void setSampleInput(String sampleInput) { this.sampleInput = sampleInput; }
    public String getSampleOutput() { return sampleOutput; }
    public void setSampleOutput(String sampleOutput) { this.sampleOutput = sampleOutput; }
    public String getFunctionMeta() { return functionMeta; }
    public void setFunctionMeta(String functionMeta) { this.functionMeta = functionMeta; }
    public String getStarterCode() { return starterCode; }
    public void setStarterCode(String starterCode) { this.starterCode = starterCode; }
}
