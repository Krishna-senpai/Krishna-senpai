const cacheKey = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 12);
  updateReadme(cacheKey);
  console.log(`Generated ${path.relative(ROOT, OUT_FILE)} for ${USERNAME}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
